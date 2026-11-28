import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import formbody from '@fastify/formbody';
import { config } from './config.js';

// Monta a instância Fastify com os plugins base. As rotas de cada feature são
// registradas pelas waves seguintes (web, API de parceiros, etc.).
export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: process.env.NODE_ENV === 'test' ? false : { level: 'info' },
  });

  await app.register(cookie, { secret: config.sessionSecret });
  await app.register(formbody);

  app.get('/health', async () => ({ status: 'ok' }));

  return app;
}
