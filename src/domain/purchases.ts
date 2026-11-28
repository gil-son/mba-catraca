import { pool, withTransaction } from '../db/pool.js';
import { id, ticketCode } from '../util/id.js';
import { charge, isValidCardNumber } from '../gateway/gateway.js';
import { ConflictError, ForbiddenError, NotFoundError, PurchaseError } from './errors.js';

export type TicketStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled' | 'refunded';
export type Channel = 'web' | 'partner';

export interface TicketRecord {
  id: string;
  eventId: string;
  code: string;
  buyerUserId: string | null;
  buyerEmail: string | null;
  channel: Channel;
  status: TicketStatus;
  priceCents: number;
  checkedIn: boolean;
  createdAt: Date;
  resolvedAt: Date | null;
}

interface TicketDbRow {
  id: string;
  event_id: string;
  code: string;
  buyer_user_id: string | null;
  buyer_email: string | null;
  channel: Channel;
  status: TicketStatus;
  price_cents: number;
  checked_in: boolean;
  created_at: Date;
  resolved_at: Date | null;
}

function mapTicket(r: TicketDbRow): TicketRecord {
  return {
    id: r.id,
    eventId: r.event_id,
    code: r.code,
    buyerUserId: r.buyer_user_id,
    buyerEmail: r.buyer_email,
    channel: r.channel,
    status: r.status,
    priceCents: r.price_cents,
    checkedIn: r.checked_in,
    createdAt: r.created_at,
    resolvedAt: r.resolved_at,
  };
}

export interface PurchaseInput {
  eventId: string;
  channel: Channel;
  buyerUserId?: string | null;
  buyerEmail?: string | null;
  cardNumber: string;
}

/**
 * Cria uma compra de um ingresso (R06). A compra:
 *  - valida o cartão (16 dígitos) — caso contrário invalid_request;
 *  - em transação com trava na linha do evento (SELECT ... FOR UPDATE), confere que o evento
 *    está publicado (event_not_available) e que há vaga (sold_out) — garantindo R07 sob concorrência;
 *  - nasce pendente, já ocupando vaga (R05), com o preço vigente (R03) e código único (R09);
 *  - é respondida SEM esperar o gateway: o pagamento é agendado após o commit (R06/R08).
 */
export async function createPurchase(input: PurchaseInput): Promise<TicketRecord> {
  if (!isValidCardNumber(input.cardNumber)) {
    throw new PurchaseError('invalid_request');
  }

  const ticket = await withTransaction(async (client) => {
    const { rows: evRows } = await client.query<{ id: string; status: string; capacity: number; price_cents: number }>(
      'SELECT id, status, capacity, price_cents FROM events WHERE id = $1 FOR UPDATE',
      [input.eventId],
    );
    const ev = evRows[0];
    if (!ev || ev.status !== 'published') {
      throw new PurchaseError('event_not_available');
    }

    const { rows: occRows } = await client.query<{ count: string }>(
      `SELECT count(*)::int AS count FROM tickets WHERE event_id = $1 AND status IN ('pending','confirmed')`,
      [input.eventId],
    );
    const occupied = Number(occRows[0]?.count ?? 0);
    if (occupied >= ev.capacity) {
      throw new PurchaseError('sold_out');
    }

    const ticketId = id('tkt');
    // Código único (R09): tenta algumas vezes com SAVEPOINT em caso de colisão.
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = ticketCode();
      await client.query('SAVEPOINT tkt_ins');
      try {
        const { rows } = await client.query<TicketDbRow>(
          `INSERT INTO tickets (id, event_id, code, buyer_user_id, buyer_email, channel, status, price_cents, card_number)
           VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8)
           RETURNING *`,
          [ticketId, input.eventId, code, input.buyerUserId ?? null, input.buyerEmail ?? null, input.channel, ev.price_cents, input.cardNumber],
        );
        await client.query('RELEASE SAVEPOINT tkt_ins');
        return mapTicket(rows[0]);
      } catch (err) {
        const code23505 = typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
        await client.query('ROLLBACK TO SAVEPOINT tkt_ins');
        if (code23505) continue;
        throw err;
      }
    }
    throw new Error('Não foi possível gerar um código único de ingresso.');
  });

  // Agenda o gateway DEPOIS do commit (o ingresso pendente já está persistido).
  charge(input.cardNumber, (approved) => resolveGateway(ticket.id, approved));
  return ticket;
}

/**
 * Aplica o resultado do gateway (R08). Só transiciona ingressos AINDA pendentes; qualquer
 * resposta tardia (inclusive após cancelamento, R11) encontra status != 'pending' e é ignorada.
 */
export async function resolveGateway(ticketId: string, approved: boolean): Promise<void> {
  await withTransaction(async (client) => {
    const { rows } = await client.query<{ status: TicketStatus }>(
      'SELECT status FROM tickets WHERE id = $1 FOR UPDATE',
      [ticketId],
    );
    const t = rows[0];
    if (!t || t.status !== 'pending') return;
    await client.query('UPDATE tickets SET status = $2, resolved_at = now() WHERE id = $1', [
      ticketId,
      approved ? 'confirmed' : 'declined',
    ]);
  });
}

/**
 * Cancela um evento publicado (R11): irreversível. Marca o evento como cancelado e reconcilia
 * os ingressos — confirmados→estornados, pendentes→cancelados — travando todos os ingressos
 * ativos primeiro, para que nenhuma resposta do gateway se intercale na reconciliação.
 */
export async function cancelEvent(eventId: string, organizerId: string): Promise<void> {
  await withTransaction(async (client) => {
    const { rows } = await client.query<{ organizer_id: string; status: string }>(
      'SELECT organizer_id, status FROM events WHERE id = $1 FOR UPDATE',
      [eventId],
    );
    const ev = rows[0];
    if (!ev) throw new NotFoundError();
    if (ev.organizer_id !== organizerId) throw new ForbiddenError();
    if (ev.status === 'cancelled') return; // já cancelado (irreversível)
    if (ev.status !== 'published') throw new ConflictError('Só um evento publicado pode ser cancelado.');

    // Trava todos os ingressos ativos do evento para fechar corrida com o gateway.
    await client.query(
      `SELECT id FROM tickets WHERE event_id = $1 AND status IN ('pending','confirmed') FOR UPDATE`,
      [eventId],
    );
    await client.query(`UPDATE events SET status = 'cancelled', cancelled_at = now() WHERE id = $1`, [eventId]);
    await client.query(`UPDATE tickets SET status = 'refunded' WHERE event_id = $1 AND status = 'confirmed'`, [eventId]);
    await client.query(`UPDATE tickets SET status = 'cancelled' WHERE event_id = $1 AND status = 'pending'`, [eventId]);
  });
}

export async function getTicket(ticketId: string): Promise<TicketRecord | null> {
  const { rows } = await pool.query<TicketDbRow>('SELECT * FROM tickets WHERE id = $1', [ticketId]);
  return rows[0] ? mapTicket(rows[0]) : null;
}

export async function getTicketByCode(code: string): Promise<TicketRecord | null> {
  const { rows } = await pool.query<TicketDbRow>('SELECT * FROM tickets WHERE code = $1', [code]);
  return rows[0] ? mapTicket(rows[0]) : null;
}

export async function listTicketsByUser(userId: string): Promise<Array<TicketRecord & { eventName: string }>> {
  const { rows } = await pool.query<TicketDbRow & { event_name: string }>(
    `SELECT t.*, e.name AS event_name
       FROM tickets t JOIN events e ON e.id = t.event_id
      WHERE t.buyer_user_id = $1
      ORDER BY t.created_at DESC`,
    [userId],
  );
  return rows.map((r) => ({ ...mapTicket(r), eventName: r.event_name }));
}

/**
 * Recupera ingressos pendentes após um restart do processo: reagenda o gateway para eles,
 * para que não fiquem presos em 'pending' (os timers em memória se perdem no restart).
 */
export async function recoverPendingTickets(): Promise<void> {
  const { rows } = await pool.query<{ id: string; card_number: string }>(
    `SELECT t.id, t.card_number
       FROM tickets t JOIN events e ON e.id = t.event_id
      WHERE t.status = 'pending' AND e.status = 'published'`,
  );
  for (const r of rows) {
    charge(r.card_number, (approved) => resolveGateway(r.id, approved));
  }
  if (rows.length > 0) console.log(`recovery: reagendado gateway para ${rows.length} ingresso(s) pendente(s)`);
}
