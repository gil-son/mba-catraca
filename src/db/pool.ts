import pg from 'pg';
import { config } from '../config.js';

// Pool único de conexões Postgres compartilhado pela aplicação.
export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 20,
});

export type PoolClient = pg.PoolClient;

/** Executa uma função dentro de uma transação, com COMMIT/ROLLBACK automático. */
export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
