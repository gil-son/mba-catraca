import { pool, withTransaction } from '../db/pool.js';
import { id } from '../util/id.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from './errors.js';

export type EventStatus = 'draft' | 'published' | 'cancelled';

export interface EventRecord {
  id: string;
  organizerId: string;
  name: string;
  startsAt: Date;
  location: string;
  capacityUnits: number;
  priceCents: number;
  status: EventStatus;
  cancelledAt: Date | null;
}

export interface EventWithSeats extends EventRecord {
  occupied: number;
  availableSeats: number;
}

export interface EventInput {
  name: string;
  startsAt: Date;
  location: string;
  capacity: number;
  priceCents: number;
}

interface EventDbRow {
  id: string;
  organizer_id: string;
  name: string;
  starts_at: Date;
  location: string;
  capacity: number;
  price_cents: number;
  status: EventStatus;
  cancelled_at: Date | null;
}

function mapRow(r: EventDbRow): EventRecord {
  return {
    id: r.id,
    organizerId: r.organizer_id,
    name: r.name,
    startsAt: r.starts_at,
    location: r.location,
    capacityUnits: r.capacity,
    priceCents: r.price_cents,
    status: r.status,
    cancelledAt: r.cancelled_at,
  };
}

/** Vagas disponíveis (R05): lotação − ocupadas; 0 se cancelado. */
export function availableSeats(ev: EventRecord, occupied: number): number {
  if (ev.status === 'cancelled') return 0;
  return Math.max(0, ev.capacityUnits - occupied);
}

/** Valida os campos de um evento (R01). Lança ValidationError com a lista de problemas. */
function validateInput(input: EventInput, now: Date): void {
  const errors: string[] = [];
  if (!input.name || input.name.trim().length < 1) errors.push('Nome é obrigatório.');
  if (!(input.startsAt instanceof Date) || Number.isNaN(input.startsAt.getTime())) {
    errors.push('Data/hora de início inválida.');
  } else if (input.startsAt.getTime() <= now.getTime()) {
    errors.push('A data de início precisa estar no futuro.');
  }
  if (!input.location || input.location.trim().length < 1) errors.push('Local é obrigatório.');
  if (!Number.isInteger(input.capacity) || input.capacity < 1) errors.push('Lotação deve ser inteiro ≥ 1.');
  if (!Number.isInteger(input.priceCents) || input.priceCents <= 0) errors.push('Preço deve ser maior que zero.');
  if (errors.length > 0) throw new ValidationError(errors);
}

export async function createEvent(organizerId: string, input: EventInput): Promise<EventRecord> {
  validateInput(input, new Date());
  const eventId = id('evt');
  const { rows } = await pool.query<EventDbRow>(
    `INSERT INTO events (id, organizer_id, name, starts_at, location, capacity, price_cents, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft')
     RETURNING *`,
    [eventId, organizerId, input.name.trim(), input.startsAt, input.location.trim(), input.capacity, input.priceCents],
  );
  return mapRow(rows[0]);
}

async function occupiedSeats(eventId: string): Promise<number> {
  const { rows } = await pool.query<{ count: string }>(
    `SELECT count(*)::int AS count FROM tickets WHERE event_id = $1 AND status IN ('pending', 'confirmed')`,
    [eventId],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function getEvent(eventId: string): Promise<EventRecord | null> {
  const { rows } = await pool.query<EventDbRow>('SELECT * FROM events WHERE id = $1', [eventId]);
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function getEventWithSeats(eventId: string): Promise<EventWithSeats | null> {
  const ev = await getEvent(eventId);
  if (!ev) return null;
  const occupied = await occupiedSeats(eventId);
  return { ...ev, occupied, availableSeats: availableSeats(ev, occupied) };
}

/** Evento de um organizador, garantindo posse (R13). */
export async function getOwnedEvent(eventId: string, organizerId: string): Promise<EventWithSeats | null> {
  const ev = await getEventWithSeats(eventId);
  if (!ev) return null;
  if (ev.organizerId !== organizerId) throw new ForbiddenError();
  return ev;
}

export async function listEventsByOrganizer(organizerId: string): Promise<EventWithSeats[]> {
  const { rows } = await pool.query<EventDbRow & { occupied: number }>(
    `SELECT e.*,
            (SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.status IN ('pending','confirmed'))::int AS occupied
       FROM events e
      WHERE e.organizer_id = $1
      ORDER BY e.created_at DESC`,
    [organizerId],
  );
  return rows.map((r) => {
    const ev = mapRow(r);
    return { ...ev, occupied: Number(r.occupied), availableSeats: availableSeats(ev, Number(r.occupied)) };
  });
}

/** Eventos à venda (publicados e não cancelados), com vagas disponíveis — vitrine e API (R02, R05). */
export async function listPublishedEvents(): Promise<EventWithSeats[]> {
  const { rows } = await pool.query<EventDbRow & { occupied: number }>(
    `SELECT e.*,
            (SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.status IN ('pending','confirmed'))::int AS occupied
       FROM events e
      WHERE e.status = 'published'
      ORDER BY e.starts_at ASC`,
  );
  return rows.map((r) => {
    const ev = mapRow(r);
    return { ...ev, occupied: Number(r.occupied), availableSeats: availableSeats(ev, Number(r.occupied)) };
  });
}

export async function publishEvent(eventId: string, organizerId: string): Promise<EventRecord> {
  const ev = await getEvent(eventId);
  if (!ev) throw new NotFoundError();
  if (ev.organizerId !== organizerId) throw new ForbiddenError();
  if (ev.status === 'cancelled') throw new ConflictError('Evento cancelado não pode ser publicado.');
  if (ev.status === 'published') return ev;
  const { rows } = await pool.query<EventDbRow>(
    `UPDATE events SET status = 'published' WHERE id = $1 RETURNING *`,
    [eventId],
  );
  return mapRow(rows[0]);
}

/**
 * Edita um evento (R01 na edição, R03 para lotação/preço). Dono obrigatório (R13).
 * Evento cancelado não pode ser editado (R11).
 */
export async function updateEvent(eventId: string, organizerId: string, input: EventInput): Promise<EventRecord> {
  return withTransaction(async (client) => {
    const { rows: evRows } = await client.query<EventDbRow>('SELECT * FROM events WHERE id = $1 FOR UPDATE', [eventId]);
    const current = evRows[0];
    if (!current) throw new NotFoundError();
    if (current.organizer_id !== organizerId) throw new ForbiddenError();
    if (current.status === 'cancelled') throw new ConflictError('Evento cancelado não pode ser editado.');

    validateInput(input, new Date());

    // R03: a lotação não pode ficar menor que as vagas ocupadas.
    const { rows: occRows } = await client.query<{ count: string }>(
      `SELECT count(*)::int AS count FROM tickets WHERE event_id = $1 AND status IN ('pending','confirmed')`,
      [eventId],
    );
    const occupied = Number(occRows[0]?.count ?? 0);
    if (input.capacity < occupied) {
      throw new ConflictError(`Lotação (${input.capacity}) não pode ser menor que as vagas ocupadas (${occupied}).`);
    }

    const { rows } = await client.query<EventDbRow>(
      `UPDATE events
          SET name = $2, starts_at = $3, location = $4, capacity = $5, price_cents = $6
        WHERE id = $1
        RETURNING *`,
      [eventId, input.name.trim(), input.startsAt, input.location.trim(), input.capacity, input.priceCents],
    );
    return mapRow(rows[0]);
  });
}
