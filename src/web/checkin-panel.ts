import type { FastifyInstance } from 'fastify';
import { requireOrganizer } from '../auth/session.js';
import { getOwnedEvent, type EventWithSeats } from '../domain/events.js';
import { ForbiddenError } from '../domain/errors.js';
import { checkIn, eventPanel, CHECKIN_MESSAGES } from '../domain/checkin.js';
import { managementSections } from './management.js';
import { esc, layout, money } from './html.js';

// Painel (R12) + campo de check-in (R10) injetados na página de gestão do evento (R04).
async function panelAndCheckinHtml(ev: EventWithSeats): Promise<string> {
  const p = await eventPanel(ev.id);
  if (!p) return '';
  const checkinField =
    ev.status === 'cancelled'
      ? '<p><strong>Evento cancelado</strong></p>'
      : `<form method="post" action="/organizer/eventos/${esc(ev.id)}/checkin">
  <label>Código do ingresso <input type="text" name="code" required></label>
  <button type="submit">Check-in</button>
</form>`;
  return `
<h2>Painel</h2>
<table>
  <tr><th>Confirmados</th><td>${p.confirmed}</td></tr>
  <tr><th>Pendentes</th><td>${p.pending}</td></tr>
  <tr><th>Check-ins</th><td>${p.checkins}</td></tr>
  <tr><th>Vagas disponíveis</th><td>${p.available}</td></tr>
  <tr><th>Receita</th><td>${esc(money(p.revenueCents))}</td></tr>
  <tr><th>Estornados</th><td>${p.refunded}</td></tr>
</table>
<h2>Check-in</h2>
${checkinField}`;
}

export function registerCheckinPanel(app: FastifyInstance): void {
  // Adiciona o painel + check-in a toda página de gestão (F03 renderiza as seções extras).
  managementSections.push((ev) => panelAndCheckinHtml(ev));

  app.post<{ Params: { id: string }; Body: { code?: string } }>('/organizer/eventos/:id/checkin', async (req, reply) => {
    if (!requireOrganizer(req, reply)) return;

    let ev: EventWithSeats | null;
    try {
      ev = await getOwnedEvent(req.params.id, req.currentUser!.id);
    } catch (err) {
      if (err instanceof ForbiddenError) {
        return reply.code(404).type('text/html').send(
          layout({ title: 'Não encontrado', user: req.currentUser, body: '<h1>Evento não encontrado</h1>' }),
        );
      }
      throw err;
    }
    if (!ev) {
      return reply.code(404).type('text/html').send(
        layout({ title: 'Não encontrado', user: req.currentUser, body: '<h1>Evento não encontrado</h1>' }),
      );
    }

    const code = (req.body?.code ?? '').trim();
    const result = await checkIn(ev.id, code);
    const message = CHECKIN_MESSAGES[result];

    const fresh = await getOwnedEvent(ev.id, req.currentUser!.id);
    const panel = fresh ? await panelAndCheckinHtml(fresh) : '';

    reply.type('text/html').send(
      layout({
        title: `Check-in · ${ev.name}`,
        user: req.currentUser,
        body: `
<h1>Check-in — ${esc(ev.name)}</h1>
<div class="card"><p>Código <code>${esc(code || '—')}</code>: <strong>${esc(message)}</strong></p></div>
${panel}
<p><a href="/organizer/eventos/${esc(ev.id)}">Voltar à gestão</a></p>`,
      }),
    );
  });
}
