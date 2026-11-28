import { pool } from '../src/db/pool.js';
import { config } from '../src/config.js';
import { hashPassword } from '../src/security/password.js';

// Seed idempotente: dois organizadores, um participante e a chave de parceiro.
// Pode rodar de novo sem erro (ON CONFLICT). As credenciais ficam no README.
const USERS = [
  { id: 'org_a', role: 'organizer', name: 'Organizador A', email: 'organizador-a@catraca.local', password: 'senha-org-a' },
  { id: 'org_b', role: 'organizer', name: 'Organizador B', email: 'organizador-b@catraca.local', password: 'senha-org-b' },
  { id: 'part_seed', role: 'participant', name: 'Participante Seed', email: 'participante@catraca.local', password: 'senha-participante' },
];

async function seed(): Promise<void> {
  for (const u of USERS) {
    await pool.query(
      `INSERT INTO users (id, role, name, email, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             role = EXCLUDED.role,
             password_hash = EXCLUDED.password_hash`,
      [u.id, u.role, u.name, u.email, hashPassword(u.password)],
    );
    console.log(`seed: usuário ${u.email} (${u.role})`);
  }

  await pool.query(
    `INSERT INTO partner_keys (key, name)
     VALUES ($1, $2)
     ON CONFLICT (key) DO NOTHING`,
    [config.partnerApiKey, 'Parceiro padrão (dev)'],
  );
  console.log(`seed: chave de parceiro ${config.partnerApiKey}`);
}

seed()
  .then(async () => {
    await pool.end();
    console.log('seed: concluído');
  })
  .catch(async (err) => {
    console.error('seed: falhou', err);
    await pool.end();
    process.exit(1);
  });
