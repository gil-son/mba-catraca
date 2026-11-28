import { buildApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { recoverPendingTickets } from './domain/purchases.js';

async function main(): Promise<void> {
  const app = await buildApp();

  // Reagenda o gateway para ingressos pendentes que sobraram de um processo anterior.
  await recoverPendingTickets().catch((err) => console.error('recovery falhou', err));

  try {
    await app.listen({ port: config.port, host: '0.0.0.0' });
    console.log(`Catraca no ar em http://0.0.0.0:${config.port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`Recebido ${signal}, encerrando...`);
    await app.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

void main();
