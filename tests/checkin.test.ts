import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db/pool.js';
import { createPurchase, getTicket, cancelEvent } from '../src/domain/purchases.js';
import { checkIn, eventPanel } from '../src/domain/checkin.js';
import { makePublishedEvent, waitFor, sleep } from './helpers.js';

const ORG = 'org_a';
const CARD_OK = '4000000000000001';
const CARD_SLOW = '4000000000000003';

test('AC-F06-1 (R10): mensagens e ordem do check-in', async () => {
  const eventId = await makePublishedEvent(ORG, { capacity: 3, priceCents: 15000 });

  // Ingresso confirmado.
  const t = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'c@x.com', cardNumber: CARD_OK });
  await waitFor(async () => (await getTicket(t.id))!.status === 'confirmed');

  // Código inexistente → inválido para este evento.
  assert.equal(await checkIn(eventId, 'ZZZZZZZZ'), 'invalid_event');

  // Ingresso de outro evento → inválido para este evento.
  const other = await makePublishedEvent(ORG, { capacity: 1 });
  const tOther = await createPurchase({ eventId: other, channel: 'partner', buyerEmail: 'o@x.com', cardNumber: CARD_OK });
  assert.equal(await checkIn(eventId, tOther.code), 'invalid_event');

  // Ingresso pendente (0003 lento) → não confirmado.
  const pend = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'p@x.com', cardNumber: CARD_SLOW });
  assert.equal(await checkIn(eventId, pend.code), 'not_confirmed');

  // Confirmado → entrada liberada; de novo → já utilizado.
  assert.equal(await checkIn(eventId, t.code), 'granted');
  assert.equal(await checkIn(eventId, t.code), 'already_used');

  await sleep(3200); // deixa o 0003 responder
});

test('AC-F06-2 (R12) / CF-09/10: painel conta e receita usa preço vigente; cancelamento zera', async () => {
  const eventId = await makePublishedEvent(ORG, { capacity: 3, priceCents: 15000 });

  const a = await createPurchase({ eventId, channel: 'web', buyerUserId: 'part_seed', cardNumber: CARD_OK });
  const b = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'b@x.com', cardNumber: CARD_OK });
  await waitFor(async () => (await getTicket(a.id))!.status === 'confirmed' && (await getTicket(b.id))!.status === 'confirmed');

  await checkIn(eventId, a.code); // 1 check-in

  let p = (await eventPanel(eventId))!;
  assert.equal(p.confirmed, 2, 'confirmados');
  assert.equal(p.checkins, 1, 'check-ins');
  assert.equal(p.pending, 0, 'pendentes');
  assert.equal(p.available, 1, 'vagas disponíveis');
  assert.equal(p.revenueCents, 30000, 'receita = 2 x 15000');
  assert.equal(p.refunded, 0);

  // Cancela: confirmados → estornados; receita zera; estornados = 2; vagas = 0 (R11/R12).
  await cancelEvent(eventId, ORG);
  p = (await eventPanel(eventId))!;
  assert.equal(p.confirmed, 0);
  assert.equal(p.checkins, 0);
  assert.equal(p.refunded, 2);
  assert.equal(p.revenueCents, 0);
  assert.equal(p.available, 0);

  // Em evento cancelado, check-in → evento cancelado (R10).
  assert.equal(await checkIn(eventId, a.code), 'event_cancelled');
});

test.after(async () => {
  await sleep(800);
  await pool.end();
});
