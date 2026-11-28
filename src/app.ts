import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import { config } from './config.js';
import { registerSession } from './auth/session.js';
import { registerAuthRoutes } from './web/auth-routes.js';
import { registerOrganizerRoutes } from './web/organizer-routes.js';
import { registerVitrineRoutes } from './web/vitrine-routes.js';
import { registerPartnerApi } from './web/partner-api.js';
import { registerCheckinPanel } from './web/checkin-panel.js';

// Monta a instância Fastify com os plugins base e registra as rotas de cada feature.
export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: process.env.NODE_ENV === 'test' ? false : { level: 'info' },
  });

  await app.register(cookie, { secret: config.sessionSecret });
  await app.register(formbody);

  app.get('/health', async () => ({ status: 'ok' }));

  // F02 — Contas & Sessão
  registerSession(app);
  registerAuthRoutes(app);

  // F03 — Eventos, Compra-core & Cancelamento (área do organizador)
  registerOrganizerRoutes(app);

  // F04 — Vitrine & Compra (participante)
  registerVitrineRoutes(app);

  // F05 — API de Parceiros
  registerPartnerApi(app);

  // F06 — Check-in & Painel (adiciona painel/check-in à página de gestão)
  registerCheckinPanel(app);

  return app;
}
