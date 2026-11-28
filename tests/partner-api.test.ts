import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { config } from '../src/config.js';
import { getEventWithSeats } from '../src/domain/events.js';
import { createPurchase } from '../src/domain/purchases.js';
import { makePublishedEvent, sleep } from './helpers.js';

const KEY = config.partnerApiKey;
const ORG = 'org_a';
const CARD_OK = '4000000000000001';

test('AC-F05-1: sem chave e com chave inválida → 401 unauthorized nas três rotas', async () => {
  const app = await buildApp();
  const routes: Array<[string, string]> = [
    ['GET', '/api/partner/events'],
    ['POST', '/api/partner/events/x/purchases'],
    ['GET', '/api/partner/tickets/x'],
  ];
  for (const [method, url] of routes) {
    const noKey = await app.inject({ method: method as 'GET', url });
    assert.equal(noKey.statusCode, 401, `${url} sem chave`);
    assert.deepEqual(noKey.json(), { error: 'unauthorized' });

    const badKey = await app.inject({ method: method as 'GET', url, headers: { 'x-api-key': 'errada' } });
    assert.equal(badKey.statusCode, 401, `${url} chave errada`);
  }
  await app.close();
});

test('AC-F05-2 / CF-08: GET /events lista publicados com availableSeats (R05)', async () => {
  const app = await buildApp();
  const eventId = await makePublishedEvent(ORG, { capacity: 2, priceCents: 10000, name: 'API Jazz' });
  const res = await app.inject({ method: 'GET', url: '/api/partner/events', headers: { 'x-api-key': KEY } });
  assert.equal(res.statusCode, 200);
  const list = res.json() as Array<{ id: string; availableSeats: number; priceCents: number }>;
  const found = list.find((e) => e.id === eventId);
  assert.ok(found, 'evento publicado aparece na listagem');
  assert.equal(found!.availableSeats, 2);
  assert.equal(found!.priceCents, 10000);
  await app.close();
});

test('AC-F05-3: ordem de erros 422 → 404; e compra 202 pending', async () => {
  const app = await buildApp();
  // 422 invalid_request (cartão curto)
  const bad = await app.inject({
    method: 'POST',
    url: '/api/partner/events/qualquer/purchases',
    headers: { 'x-api-key': KEY, 'content-type': 'application/json' },
    payload: { buyerEmail: 'a@x.com', cardNumber: '123' },
  });
  assert.equal(bad.statusCode, 422);
  assert.deepEqual(bad.json(), { error: 'invalid_request' });

  // 404 event_not_available (evento inexistente, corpo válido)
  const notFound = await app.inject({
    method: 'POST',
    url: '/api/partner/events/evt_inexistente/purchases',
    headers: { 'x-api-key': KEY, 'content-type': 'application/json' },
    payload: { buyerEmail: 'a@x.com', cardNumber: CARD_OK },
  });
  assert.equal(notFound.statusCode, 404);
  assert.deepEqual(notFound.json(), { error: 'event_not_available' });

  // 202 pending
  const eventId = await makePublishedEvent(ORG, { capacity: 1 });
  const ok = await app.inject({
    method: 'POST',
    url: `/api/partner/events/${eventId}/purchases`,
    headers: { 'x-api-key': KEY, 'content-type': 'application/json' },
    payload: { buyerEmail: 'a@x.com', cardNumber: CARD_OK },
  });
  assert.equal(ok.statusCode, 202);
  const bodyOk = ok.json() as { ticketId: string; code: string; status: string };
  assert.equal(bodyOk.status, 'pending');
  assert.ok(bodyOk.ticketId && bodyOk.code);

  // Agora está lotado → 409 sold_out
  const soldOut = await app.inject({
    method: 'POST',
    url: `/api/partner/events/${eventId}/purchases`,
    headers: { 'x-api-key': KEY, 'content-type': 'application/json' },
    payload: { buyerEmail: 'b@x.com', cardNumber: CARD_OK },
  });
  assert.equal(soldOut.statusCode, 409);
  assert.deepEqual(soldOut.json(), { error: 'sold_out' });
  await app.close();
});

test('AC-F05-4: GET /tickets/:id contrato; inexistente → 404 ticket_not_found', async () => {
  const app = await buildApp();
  const eventId = await makePublishedEvent(ORG, { capacity: 1 });
  const t = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'c@x.com', cardNumber: CARD_OK });

  const res = await app.inject({ method: 'GET', url: `/api/partner/tickets/${t.id}`, headers: { 'x-api-key': KEY } });
  assert.equal(res.statusCode, 200);
  const body = res.json() as Record<string, unknown>;
  assert.equal(body.ticketId, t.id);
  assert.equal(body.eventId, eventId);
  assert.equal(body.checkedIn, false);
  assert.ok(['pending', 'confirmed'].includes(body.status as string));

  const nf = await app.inject({ method: 'GET', url: '/api/partner/tickets/tkt_nope', headers: { 'x-api-key': KEY } });
  assert.equal(nf.statusCode, 404);
  assert.deepEqual(nf.json(), { error: 'ticket_not_found' });
  await app.close();
});

test('CF-08: compra pela API ocupa a mesma vaga (availableSeats cai)', async () => {
  const app = await buildApp();
  const eventId = await makePublishedEvent(ORG, { capacity: 1 });
  await app.inject({
    method: 'POST',
    url: `/api/partner/events/${eventId}/purchases`,
    headers: { 'x-api-key': KEY, 'content-type': 'application/json' },
    payload: { buyerEmail: 'z@x.com', cardNumber: CARD_OK },
  });
  const ev = await getEventWithSeats(eventId);
  assert.equal(ev!.availableSeats, 0);
  await app.close();
});

test.after(async () => {
  await sleep(800);
  await pool.end();
});
