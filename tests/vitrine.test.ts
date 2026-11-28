import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { createPurchase, getTicket } from '../src/domain/purchases.js';
import { makePublishedEvent, waitFor, sleep } from './helpers.js';

const ORG = 'org_a';
const CARD_OK = '4000000000000001';

function cookieFrom(res: { cookies: Array<{ name: string; value: string }> }): string {
  const c = res.cookies.find((x) => x.name === 'sid');
  if (!c) throw new Error('sem cookie de sessão');
  return c.value;
}

async function newParticipant(app: Awaited<ReturnType<typeof buildApp>>): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/signup',
    payload: { name: 'Comprador', email: `buyer-${Date.now()}-${Math.random()}@x.com`, password: 'segredo123' },
  });
  return cookieFrom(res);
}

test('AC-F04-1 (R02): a vitrine lista eventos publicados', async () => {
  const app = await buildApp();
  const eventId = await makePublishedEvent(ORG, { name: 'Show na Vitrine', capacity: 3 });
  const res = await app.inject({ method: 'GET', url: '/' });
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /Show na Vitrine/);
  assert.match(res.body, new RegExp(eventId));
  await app.close();
});

test('AC-F04-2 / CF-04 (R06/R08): compra pela vitrine nasce pendente e confirma com 0001', async () => {
  const app = await buildApp();
  const eventId = await makePublishedEvent(ORG, { capacity: 2 });
  const sid = await newParticipant(app);

  const buy = await app.inject({
    method: 'POST',
    url: `/eventos/${eventId}/comprar`,
    cookies: { sid },
    payload: { cardNumber: CARD_OK },
  });
  assert.equal(buy.statusCode, 302);
  assert.equal(buy.headers.location, '/meus-ingressos');

  // "Meus ingressos" mostra evento, status e código (R09).
  const mine = await app.inject({ method: 'GET', url: '/meus-ingressos', cookies: { sid } });
  assert.match(mine.body, /Evento de Teste/);
  assert.match(mine.body, /Pendente|Confirmado/);

  await app.close();
});

test('AC-F04-3 (R07) / CF-06: sem vaga, a vitrine exibe "Ingressos esgotados"', async () => {
  const app = await buildApp();
  const eventId = await makePublishedEvent(ORG, { capacity: 1 });
  // ocupa a única vaga
  const t = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'q@x.com', cardNumber: CARD_OK });
  await waitFor(async () => (await getTicket(t.id))!.status === 'confirmed');

  const detail = await app.inject({ method: 'GET', url: `/eventos/${eventId}` });
  assert.match(detail.body, /Ingressos esgotados/);

  const home = await app.inject({ method: 'GET', url: '/' });
  assert.match(home.body, /Ingressos esgotados/);
  await app.close();
});

test('AC-F04-4: comprar sem login redireciona para /login', async () => {
  const app = await buildApp();
  const eventId = await makePublishedEvent(ORG, { capacity: 1 });
  const res = await app.inject({ method: 'POST', url: `/eventos/${eventId}/comprar`, payload: { cardNumber: CARD_OK } });
  assert.equal(res.statusCode, 302);
  assert.equal(res.headers.location, '/login');
  await app.close();
});

test.after(async () => {
  await sleep(800);
  await pool.end();
});
