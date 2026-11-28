import { pool } from '../db/pool.js';
import { hashPassword, verifyPassword } from '../security/password.js';
import { id } from '../util/id.js';

export type Role = 'organizer' | 'participant';

export interface AppUser {
  id: string;
  role: Role;
  name: string;
  email: string;
}

interface UserRow extends AppUser {
  password_hash: string;
}

export async function findUserById(userId: string): Promise<AppUser | null> {
  const { rows } = await pool.query<AppUser>(
    'SELECT id, role, name, email FROM users WHERE id = $1',
    [userId],
  );
  return rows[0] ?? null;
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const { rows } = await pool.query<UserRow>(
    'SELECT id, role, name, email, password_hash FROM users WHERE email = $1',
    [email.toLowerCase()],
  );
  return rows[0] ?? null;
}

export async function authenticate(email: string, password: string): Promise<AppUser | null> {
  const row = await findUserByEmail(email);
  if (!row) return null;
  if (!verifyPassword(password, row.password_hash)) return null;
  return { id: row.id, role: row.role, name: row.name, email: row.email };
}

export class EmailInUseError extends Error {}

/** Cria uma conta de participante (organizadores vêm só da seed). */
export async function createParticipant(name: string, email: string, password: string): Promise<AppUser> {
  const existing = await findUserByEmail(email);
  if (existing) throw new EmailInUseError('E-mail já cadastrado');
  const userId = id('part');
  await pool.query(
    `INSERT INTO users (id, role, name, email, password_hash)
     VALUES ($1, 'participant', $2, $3, $4)`,
    [userId, name, email.toLowerCase(), hashPassword(password)],
  );
  return { id: userId, role: 'participant', name, email: email.toLowerCase() };
}

export function isValidEmail(email: unknown): email is string {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
