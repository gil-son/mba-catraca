import type { FastifyInstance } from 'fastify';
import { requireParticipant } from '../auth/session.js';
import { getEventWithSeats, listPublishedEvents } from '../domain/events.js';
import { createPurchase, listTicketsByUser } from '../domain/purchases.js';
import { PurchaseError } from '../domain/errors.js';
import { isValidCardNumber } from '../gateway/gateway.js';
import { esc, layout, money } from './html.js';
import { ticketStatusLabel } from './ticket-status.js';

function formatDateTime(d: Date): string {
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

const SOLD_OUT = 'Ingressos esgotados';

export function registerVitrineRoutes(app: FastifyInstance): void {
  // Vitrine (R02): só eventos publicados e não cancelados.
  app.get('/', async (req, reply) => {
    const events = await listPublishedEvents();
    const cards = events
      .map((e) => {
        const soldOut = e.availableSeats <= 0;
        return `<div class="card">
          <h3><a href="/eventos/${esc(e.id)}">${esc(e.name)}</a></h3>
          <p>${esc(formatDateTime(e.startsAt))} · ${esc(e.location)}</p>
          <p><strong>${esc(money(e.priceCents))}</strong> · ${soldOut ? `<span>${SOLD_OUT}</span>` : `${e.availableSeats} vaga(s)`}</p>
        </div>`;
      })
      .join('');
    reply.type('text/html').send(
      layout({
        title: 'Vitrine',
        user: req.currentUser,
        body: `<h1>Eventos</h1>${events.length === 0 ? '<p class="muted">Nenhum evento à venda no momento.</p>' : cards}`,
      }),
    );
  });

  // Detalhe de um evento + compra.
  app.get<{ Params: { id: string } }>('/eventos/:id', async (req, reply) => {
    const ev = await getEventWithSeats(req.params.id);
    if (!ev || ev.status !== 'published') {
      return reply.code(404).type('text/html').send(
        layout({ title: 'Evento', user: req.currentUser, body: '<h1>Evento não disponível</h1><p><a href="/">Voltar à vitrine</a></p>' }),
      );
    }
    const soldOut = ev.availableSeats <= 0;
    let buyBlock: string;
    if (soldOut) {
      buyBlock = `<p><strong>${SOLD_OUT}</strong></p>`;
    } else if (!req.currentUser || req.currentUser.role !== 'participant') {
      buyBlock = `<p><a href="/login">Entre como participante</a> para comprar.</p>`;
    } else {
      buyBlock = `
<form method="post" action="/eventos/${esc(ev.id)}/comprar">
  <label>Número do cartão (16 dígitos) <input type="text" name="cardNumber" inputmode="numeric" maxlength="16" required></label>
  <button type="submit">Comprar ingresso (${esc(money(ev.priceCents))})</button>
</form>
<p class="muted">Teste: 4000000000000001 aprova; 4000000000000002 recusa.</p>`;
    }
    reply.type('text/html').send(
      layout({
        title: ev.name,
        user: req.currentUser,
        body: `
<h1>${esc(ev.name)}</h1>
<p>${esc(formatDateTime(ev.startsAt))} · ${esc(ev.location)}</p>
<p><strong>${esc(money(ev.priceCents))}</strong> · ${soldOut ? SOLD_OUT : `${ev.availableSeats} vaga(s)`}</p>
${buyBlock}`,
      }),
    );
  });

  // Compra pela vitrine (R06): nasce pendente, ocupa vaga, respondida sem esperar o gateway.
  app.post<{ Params: { id: string }; Body: { cardNumber?: string } }>('/eventos/:id/comprar', async (req, reply) => {
    if (!requireParticipant(req, reply)) return;
    const cardNumber = (req.body?.cardNumber ?? '').trim();
    if (!isValidCardNumber(cardNumber)) {
      return reply.code(400).type('text/html').send(
        layout({
          title: 'Compra',
          user: req.currentUser,
          flash: 'Número de cartão inválido (16 dígitos).',
          body: `<p><a href="/eventos/${esc(req.params.id)}">Voltar ao evento</a></p>`,
        }),
      );
    }
    try {
      await createPurchase({
        eventId: req.params.id,
        channel: 'web',
        buyerUserId: req.currentUser!.id,
        buyerEmail: req.currentUser!.email,
        cardNumber,
      });
      reply.redirect('/meus-ingressos');
    } catch (err) {
      if (err instanceof PurchaseError) {
        const msg = err.code === 'sold_out' ? SOLD_OUT : err.code === 'event_not_available' ? 'Evento não disponível.' : 'Requisição inválida.';
        const code = err.code === 'sold_out' ? 409 : err.code === 'event_not_available' ? 404 : 400;
        return reply.code(code).type('text/html').send(
          layout({ title: 'Compra', user: req.currentUser, flash: msg, body: `<p><a href="/eventos/${esc(req.params.id)}">Voltar ao evento</a></p>` }),
        );
      }
      throw err;
    }
  });

  // "Meus ingressos" (R09): evento, status e código de cada ingresso comprado.
  app.get('/meus-ingressos', async (req, reply) => {
    if (!requireParticipant(req, reply)) return;
    const tickets = await listTicketsByUser(req.currentUser!.id);
    const rows = tickets
      .map(
        (t) => `<tr><td>${esc(t.eventName)}</td><td>${esc(ticketStatusLabel(t.status))}</td><td><code>${esc(t.code)}</code></td></tr>`,
      )
      .join('');
    reply.type('text/html').send(
      layout({
        title: 'Meus ingressos',
        user: req.currentUser,
        body: `<h1>Meus ingressos</h1>${
          tickets.length === 0
            ? '<p class="muted">Você ainda não comprou ingressos.</p>'
            : `<table><thead><tr><th>Evento</th><th>Status</th><th>Código</th></tr></thead><tbody>${rows}</tbody></table>`
        }<p class="muted">Recarregue a página para ver o status atualizado.</p>`,
      }),
    );
  });
}
