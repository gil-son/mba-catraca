import type { FastifyInstance, FastifyReply } from 'fastify';
import { requireOrganizer } from '../auth/session.js';
import {
  createEvent,
  getOwnedEvent,
  listEventsByOrganizer,
  publishEvent,
  updateEvent,
  type EventWithSeats,
} from '../domain/events.js';
import { cancelEvent } from '../domain/purchases.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../domain/errors.js';
import { parseEventForm, type EventFormBody } from './event-form.js';
import { renderManagementSections } from './management.js';
import { esc, layout, money } from './html.js';

function statusLabel(status: string): string {
  return status === 'draft' ? 'Rascunho' : status === 'published' ? 'Publicado' : 'Cancelado';
}

function toInputDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(d: Date): string {
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function eventForm(action: string, values: Partial<EventFormBody>, submitLabel: string): string {
  return `
<form method="post" action="${esc(action)}">
  <label>Nome <input type="text" name="name" value="${esc(values.name ?? '')}" required></label>
  <label>Data e hora de início <input type="datetime-local" name="startsAt" value="${esc(values.startsAt ?? '')}" required></label>
  <label>Local <input type="text" name="location" value="${esc(values.location ?? '')}" required></label>
  <label>Lotação <input type="number" name="capacity" min="1" step="1" value="${esc(values.capacity ?? '')}" required></label>
  <label>Preço (R$) <input type="text" name="price" value="${esc(values.price ?? '')}" required></label>
  <button type="submit">${esc(submitLabel)}</button>
</form>`;
}

export function registerOrganizerRoutes(app: FastifyInstance): void {
  // Lista dos eventos do organizador logado (R13: só os próprios).
  app.get('/organizer', async (req, reply) => {
    if (!requireOrganizer(req, reply)) return;
    const events = await listEventsByOrganizer(req.currentUser!.id);
    const rows = events
      .map(
        (e) => `<tr>
          <td><a href="/organizer/eventos/${esc(e.id)}">${esc(e.name)}</a></td>
          <td>${esc(statusLabel(e.status))}</td>
          <td>${esc(formatDateTime(e.startsAt))}</td>
          <td>${esc(money(e.priceCents))}</td>
          <td>${e.availableSeats}/${e.capacityUnits}</td>
        </tr>`,
      )
      .join('');
    reply.type('text/html').send(
      layout({
        title: 'Meus eventos',
        user: req.currentUser,
        body: `
<h1>Meus eventos</h1>
<p><a href="/organizer/eventos/novo">+ Novo evento</a></p>
${events.length === 0 ? '<p class="muted">Você ainda não criou eventos.</p>' : `<table><thead><tr><th>Evento</th><th>Status</th><th>Início</th><th>Preço</th><th>Vagas</th></tr></thead><tbody>${rows}</tbody></table>`}`,
      }),
    );
  });

  app.get('/organizer/eventos/novo', async (req, reply) => {
    if (!requireOrganizer(req, reply)) return;
    reply.type('text/html').send(
      layout({
        title: 'Novo evento',
        user: req.currentUser,
        body: `<h1>Novo evento</h1>${eventForm('/organizer/eventos', {}, 'Criar (rascunho)')}`,
      }),
    );
  });

  app.post<{ Body: EventFormBody }>('/organizer/eventos', async (req, reply) => {
    if (!requireOrganizer(req, reply)) return;
    try {
      const input = parseEventForm(req.body ?? {});
      const ev = await createEvent(req.currentUser!.id, input);
      reply.redirect(`/organizer/eventos/${ev.id}`);
    } catch (err) {
      if (err instanceof ValidationError) {
        return reply.code(400).type('text/html').send(
          layout({
            title: 'Novo evento',
            user: req.currentUser,
            flash: err.messages.join(' '),
            body: `<h1>Novo evento</h1>${eventForm('/organizer/eventos', req.body ?? {}, 'Criar (rascunho)')}`,
          }),
        );
      }
      throw err;
    }
  });

  // Página de gestão de um evento (R04). R13: só o dono vê os dados; outros não veem nada.
  app.get<{ Params: { id: string } }>('/organizer/eventos/:id', async (req, reply) => {
    if (!requireOrganizer(req, reply)) return;
    const ev = await loadOwned(req.params.id, req.currentUser!.id, reply);
    if (!ev) return;
    await renderManagement(reply, req.currentUser!, ev);
  });

  app.post<{ Params: { id: string }; Body: EventFormBody }>('/organizer/eventos/:id/edit', async (req, reply) => {
    if (!requireOrganizer(req, reply)) return;
    try {
      const input = parseEventForm(req.body ?? {});
      await updateEvent(req.params.id, req.currentUser!.id, input);
      reply.redirect(`/organizer/eventos/${req.params.id}`);
    } catch (err) {
      if (err instanceof ValidationError || err instanceof ConflictError) {
        const ev = await loadOwned(req.params.id, req.currentUser!.id, reply);
        if (!ev) return;
        const flash = err instanceof ValidationError ? err.messages.join(' ') : err.message;
        return renderManagement(reply, req.currentUser!, ev, flash, 400);
      }
      if (handleOwnershipError(err, reply)) return;
      throw err;
    }
  });

  app.post<{ Params: { id: string } }>('/organizer/eventos/:id/publish', async (req, reply) => {
    if (!requireOrganizer(req, reply)) return;
    try {
      await publishEvent(req.params.id, req.currentUser!.id);
      reply.redirect(`/organizer/eventos/${req.params.id}`);
    } catch (err) {
      if (err instanceof ConflictError) {
        const ev = await loadOwned(req.params.id, req.currentUser!.id, reply);
        if (!ev) return;
        return renderManagement(reply, req.currentUser!, ev, err.message, 409);
      }
      if (handleOwnershipError(err, reply)) return;
      throw err;
    }
  });

  app.post<{ Params: { id: string } }>('/organizer/eventos/:id/cancel', async (req, reply) => {
    if (!requireOrganizer(req, reply)) return;
    try {
      await cancelEvent(req.params.id, req.currentUser!.id);
      reply.redirect(`/organizer/eventos/${req.params.id}`);
    } catch (err) {
      if (err instanceof ConflictError) {
        const ev = await loadOwned(req.params.id, req.currentUser!.id, reply);
        if (!ev) return;
        return renderManagement(reply, req.currentUser!, ev, err.message, 409);
      }
      if (handleOwnershipError(err, reply)) return;
      throw err;
    }
  });
}

/** Carrega o evento garantindo posse (R13). Em evento de outro dono ou inexistente, responde 404 sem dados. */
async function loadOwned(
  eventId: string,
  organizerId: string,
  reply: FastifyReply,
): Promise<EventWithSeats | null> {
  try {
    const ev = await getOwnedEvent(eventId, organizerId);
    if (!ev) {
      reply.code(404).type('text/html').send(notFoundPage());
      return null;
    }
    return ev;
  } catch (err) {
    if (err instanceof ForbiddenError) {
      // R13: não expõe nenhum dado do evento de outro organizador.
      reply.code(404).type('text/html').send(notFoundPage());
      return null;
    }
    throw err;
  }
}

function notFoundPage(): string {
  return layout({ title: 'Não encontrado', user: null, body: '<h1>Evento não encontrado</h1><p>Esse evento não existe ou não é seu.</p>' });
}

function handleOwnershipError(err: unknown, reply: FastifyReply): boolean {
  if (err instanceof ForbiddenError || err instanceof NotFoundError) {
    reply.code(404).type('text/html').send(notFoundPage());
    return true;
  }
  return false;
}

async function renderManagement(
  reply: FastifyReply,
  user: { id: string; role: 'organizer' | 'participant'; name: string; email: string },
  ev: EventWithSeats,
  flash?: string,
  code = 200,
): Promise<void> {
  const extras = await renderManagementSections(ev);
  const lifecycle =
    ev.status === 'draft'
      ? `<form method="post" action="/organizer/eventos/${esc(ev.id)}/publish"><button type="submit">Publicar</button></form>`
      : ev.status === 'published'
        ? `<form method="post" action="/organizer/eventos/${esc(ev.id)}/cancel" onsubmit="return confirm('Cancelar é irreversível. Continuar?')"><button type="submit">Cancelar evento</button></form>`
        : '<p class="muted">Evento cancelado (irreversível).</p>';

  const editSection =
    ev.status === 'cancelled'
      ? '<p class="muted">Evento cancelado não pode ser editado.</p>'
      : eventForm(`/organizer/eventos/${ev.id}/edit`, {
          name: ev.name,
          startsAt: toInputDateTime(ev.startsAt),
          location: ev.location,
          capacity: String(ev.capacityUnits),
          price: (ev.priceCents / 100).toFixed(2).replace('.', ','),
        }, 'Salvar alterações');

  reply.code(code).type('text/html').send(
    layout({
      title: `Gestão · ${ev.name}`,
      user,
      flash,
      body: `
<h1>${esc(ev.name)}</h1>
<p class="muted">Página de gestão deste evento (URL própria).</p>
<div class="card">
  <p><strong>Status:</strong> ${esc(statusLabel(ev.status))}</p>
  <p><strong>Início:</strong> ${esc(formatDateTime(ev.startsAt))}</p>
  <p><strong>Local:</strong> ${esc(ev.location)}</p>
  <p><strong>Lotação:</strong> ${ev.capacityUnits} · <strong>Vagas disponíveis:</strong> ${ev.availableSeats}</p>
  <p><strong>Preço vigente:</strong> ${esc(money(ev.priceCents))}</p>
  <div>${lifecycle}</div>
</div>
${extras}
<h2>Editar</h2>
${editSection}`,
    }),
  );
}
