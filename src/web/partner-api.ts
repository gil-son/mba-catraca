import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { listPublishedEvents } from '../domain/events.js';
import { createPurchase, getTicket } from '../domain/purchases.js';
import { PurchaseError } from '../domain/errors.js';
import { isValidEmail } from '../auth/users.js';
import { isValidCardNumber } from '../gateway/gateway.js';

async function isValidPartnerKey(key: string | undefined): Promise<boolean> {
  if (!key) return false;
  const { rowCount } = await pool.query('SELECT 1 FROM partner_keys WHERE key = $1', [key]);
  return (rowCount ?? 0) > 0;
}

interface PurchaseBody {
  buyerEmail?: unknown;
  cardNumber?: unknown;
}

/**
 * API de parceiros (contrato fixo). Prefixo /api/partner. Toda rota exige X-Api-Key válido,
 * respondendo 401 {"error":"unauthorized"} caso contrário.
 */
export function registerPartnerApi(app: FastifyInstance): void {
  app.register(
    async (api) => {
      // Autenticação por chave em todas as rotas.
      api.addHook('preHandler', async (req, reply) => {
        const key = req.headers['x-api-key'];
        const value = Array.isArray(key) ? key[0] : key;
        if (!(await isValidPartnerKey(value))) {
          return reply.code(401).send({ error: 'unauthorized' });
        }
      });

      // Eventos à venda (publicados e não cancelados), com availableSeats de R05.
      api.get('/events', async (_req, reply) => {
        const events = await listPublishedEvents();
        reply.send(
          events.map((e) => ({
            id: e.id,
            name: e.name,
            startsAt: e.startsAt.toISOString(),
            priceCents: e.priceCents,
            availableSeats: e.availableSeats,
          })),
        );
      });

      // Compra de um ingresso. Ordem de erros: 422 invalid_request → 404 event_not_available → 409 sold_out.
      api.post<{ Params: { eventId: string }; Body: PurchaseBody }>('/events/:eventId/purchases', async (req, reply) => {
        const body = req.body ?? {};
        const buyerEmail = body.buyerEmail;
        const cardNumber = body.cardNumber;
        if (typeof buyerEmail !== 'string' || !isValidEmail(buyerEmail) || !isValidCardNumber(cardNumber)) {
          return reply.code(422).send({ error: 'invalid_request' });
        }
        try {
          const ticket = await createPurchase({
            eventId: req.params.eventId,
            channel: 'partner',
            buyerEmail,
            cardNumber,
          });
          return reply.code(202).send({ ticketId: ticket.id, code: ticket.code, status: ticket.status });
        } catch (err) {
          if (err instanceof PurchaseError) {
            if (err.code === 'event_not_available') return reply.code(404).send({ error: 'event_not_available' });
            if (err.code === 'sold_out') return reply.code(409).send({ error: 'sold_out' });
            return reply.code(422).send({ error: 'invalid_request' });
          }
          throw err;
        }
      });

      // Consulta de um ingresso de qualquer canal.
      api.get<{ Params: { ticketId: string } }>('/tickets/:ticketId', async (req, reply) => {
        const ticket = await getTicket(req.params.ticketId);
        if (!ticket) return reply.code(404).send({ error: 'ticket_not_found' });
        reply.send({
          ticketId: ticket.id,
          code: ticket.code,
          eventId: ticket.eventId,
          status: ticket.status,
          checkedIn: ticket.checkedIn,
        });
      });
    },
    { prefix: '/api/partner' },
  );
}
