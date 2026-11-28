import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

function cookieFrom(res: { cookies: Array<{ name: string; value: string }> }, name: string): string | undefined {
  return res.cookies.find((c) => c.name === name)?.value;
}

test('AC-F02-1: participante cria conta, entra e a sessão o identifica', async () => {
  const app = await buildApp();
  const email = `novo-${Date.now()}@example.com`;

  const signup = await app.inject({
    method: 'POST',
    url: '/signup',
    payload: { name: 'Fulano Teste', email, password: 'segredo123' },
  });
  assert.equal(signup.statusCode, 302, 'signup deve redirecionar');
  const sid = cookieFrom(signup, 'sid');
  assert.ok(sid, 'signup deve setar cookie de sessão');

  // A sessão identifica o usuário: a navegação mostra o nome.
  const page = await app.inject({ method: 'GET', url: '/login', cookies: { sid: sid! } });
  assert.match(page.body, /Fulano Teste/);

  // Logout limpa a sessão.
  const logout = await app.inject({ method: 'POST', url: '/logout', cookies: { sid: sid! } });
  assert.equal(logout.statusCode, 302);

  await app.close();
});

test('AC-F02-1: login com senha errada é 401', async () => {
  const app = await buildApp();
  const email = `errado-${Date.now()}@example.com`;
  await app.inject({ method: 'POST', url: '/signup', payload: { name: 'Beltrano', email, password: 'segredo123' } });

  const bad = await app.inject({ method: 'POST', url: '/login', payload: { email, password: 'errada' } });
  assert.equal(bad.statusCode, 401);
  await app.close();
});

test('CF-01: organizador da seed entra e é levado à área de organizador', async () => {
  const app = await buildApp();
  const res = await app.inject({
    method: 'POST',
    url: '/login',
    payload: { email: 'organizador-a@catraca.local', password: 'senha-org-a' },
  });
  assert.equal(res.statusCode, 302);
  assert.equal(res.headers.location, '/organizer');
  assert.ok(cookieFrom(res, 'sid'));
  await app.close();
});

test('AC-F02-1: signup com e-mail inválido é rejeitado (400)', async () => {
  const app = await buildApp();
  const res = await app.inject({ method: 'POST', url: '/signup', payload: { name: 'X', email: 'nao-eh-email', password: 'segredo123' } });
  assert.equal(res.statusCode, 400);
  await app.close();
});

test.after(async () => {
  await pool.end();
});
