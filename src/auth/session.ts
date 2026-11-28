import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { findUserById, type AppUser } from './users.js';

declare module 'fastify' {
  interface FastifyRequest {
    currentUser: AppUser | null;
  }
}

const COOKIE = 'sid';

export function setSession(reply: FastifyReply, userId: string): void {
  reply.setCookie(COOKIE, userId, {
    signed: true,
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
  });
}

export function clearSession(reply: FastifyReply): void {
  reply.clearCookie(COOKIE, { path: '/' });
}

/** Popula req.currentUser em toda requisição a partir do cookie de sessão assinado. */
export function registerSession(app: FastifyInstance): void {
  app.decorateRequest('currentUser', null);
  app.addHook('preHandler', async (req) => {
    const raw = req.cookies[COOKIE];
    if (!raw) {
      req.currentUser = null;
      return;
    }
    const unsigned = req.unsignCookie(raw);
    if (!unsigned.valid || !unsigned.value) {
      req.currentUser = null;
      return;
    }
    req.currentUser = await findUserById(unsigned.value);
  });
}

/**
 * Guard de rota para a área de organizador (R13 parcial: visitante/participante não acessam).
 * Retorna true se pode seguir; caso contrário já respondeu (redirect/403) e retorna false.
 */
export function requireOrganizer(req: FastifyRequest, reply: FastifyReply): boolean {
  if (!req.currentUser) {
    reply.redirect('/login');
    return false;
  }
  if (req.currentUser.role !== 'organizer') {
    reply.code(403).type('text/html').send('<p>Acesso restrito a organizadores.</p>');
    return false;
  }
  return true;
}

export function requireParticipant(req: FastifyRequest, reply: FastifyReply): boolean {
  if (!req.currentUser) {
    reply.redirect('/login');
    return false;
  }
  if (req.currentUser.role !== 'participant') {
    reply.code(403).type('text/html').send('<p>Acesso restrito a participantes.</p>');
    return false;
  }
  return true;
}
