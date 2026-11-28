import { pool, withTransaction } from '../db/pool.js';
import { getEvent, getEventWithSeats } from './events.js';
import { getTicketByCode } from './purchases.js';

// Resultado do check-in, na ordem de precedência de R10.
export type CheckinResult = 'invalid_event' | 'event_cancelled' | 'not_confirmed' | 'already_used' | 'granted';

export const CHECKIN_MESSAGES: Record<CheckinResult, string> = {
  invalid_event: 'Ingresso inválido para este evento',
  event_cancelled: 'Evento cancelado',
  not_confirmed: 'Ingresso não confirmado',
  already_used: 'Ingresso já utilizado',
  granted: 'Entrada liberada',
};

/**
 * Check-in de um ingresso em um evento (R10). A primeira situação verdadeira, na ordem,
 * define o resultado:
 *  1) código não existe ou é de outro evento → invalid_event
 *  2) evento cancelado → event_cancelled
 *  3) ingresso não confirmado → not_confirmed
 *  4) ingresso já utilizado → already_used
 *  5) caso contrário → granted (marca o check-in atomicamente)
 */
export async function checkIn(eventId: string, code: string): Promise<CheckinResult> {
  const ticket = await getTicketByCode(code.trim());
  if (!ticket || ticket.eventId !== eventId) return 'invalid_event';

  const ev = await getEvent(eventId);
  if (!ev) return 'invalid_event';
  if (ev.status === 'cancelled') return 'event_cancelled';
  if (ticket.status !== 'confirmed') return 'not_confirmed';
  if (ticket.checkedIn) return 'already_used';

  return withTransaction(async (client) => {
    const { rows } = await client.query<{ status: string; checked_in: boolean }>(
      'SELECT status, checked_in FROM tickets WHERE id = $1 FOR UPDATE',
      [ticket.id],
    );
    const t = rows[0];
    if (!t) return 'invalid_event';
    if (t.status !== 'confirmed') return 'not_confirmed';
    if (t.checked_in) return 'already_used';
    await client.query('UPDATE tickets SET checked_in = true, checked_in_at = now() WHERE id = $1', [ticket.id]);
    return 'granted';
  });
}

export interface Panel {
  confirmed: number;
  pending: number;
  checkins: number;
  available: number;
  revenueCents: number;
  refunded: number;
}

/** Painel do evento (R12). */
export async function eventPanel(eventId: string): Promise<Panel | null> {
  const ev = await getEventWithSeats(eventId);
  if (!ev) return null;
  const { rows } = await pool.query<{
    confirmed: string;
    pending: string;
    checkins: string;
    refunded: string;
    revenue: string;
  }>(
    `SELECT
       count(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
       count(*) FILTER (WHERE status = 'pending')::int AS pending,
       count(*) FILTER (WHERE status = 'confirmed' AND checked_in)::int AS checkins,
       count(*) FILTER (WHERE status = 'refunded')::int AS refunded,
       COALESCE(sum(price_cents) FILTER (WHERE status = 'confirmed'), 0)::int AS revenue
     FROM tickets WHERE event_id = $1`,
    [eventId],
  );
  const r = rows[0];
  return {
    confirmed: Number(r.confirmed),
    pending: Number(r.pending),
    checkins: Number(r.checkins),
    refunded: Number(r.refunded),
    revenueCents: Number(r.revenue),
    available: ev.availableSeats,
  };
}
