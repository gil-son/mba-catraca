import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db/pool.js';
import {
  createEvent,
  getOwnedEvent,
  listPublishedEvents,
  publishEvent,
  updateEvent,
} from '../src/domain/events.js';
import { createPurchase, getTicket } from '../src/domain/purchases.js';
import { ConflictError, ForbiddenError, ValidationError } from '../src/domain/errors.js';
import { futureDate, makePublishedEvent, waitFor, sleep, VALID_CARD_APPROVE } from './helpers.js';

const ORG_A = 'org_a';
const ORG_B = 'org_b';

test('AC-F03-1 (R01): data no passado é rejeitada ao criar', async () => {
  await assert.rejects(
    () => createEvent(ORG_A, { name: 'Passado', startsAt: new Date(Date.now() - 86400000), location: 'X', capacity: 10, priceCents: 1000 }),
    (err) => err instanceof ValidationError,
  );
});

test('AC-F03-1 (R01): campos inválidos (lotação 0, preço 0) são rejeitados', async () => {
  await assert.rejects(
    () => createEvent(ORG_A, { name: 'Ruim', startsAt: futureDate(), location: 'X', capacity: 0, priceCents: 0 }),
    (err) => err instanceof ValidationError,
  );
});

test('AC-F03-2 (R02): rascunho fora da listagem pública; publicado aparece', async () => {
  const draft = await createEvent(ORG_A, { name: 'Rascunho X', startsAt: futureDate(), location: 'X', capacity: 2, priceCents: 5000 });
  let published = await listPublishedEvents();
  assert.ok(!published.some((e) => e.id === draft.id), 'rascunho não aparece');

  await publishEvent(draft.id, ORG_A);
  published = await listPublishedEvents();
  assert.ok(published.some((e) => e.id === draft.id), 'publicado aparece');
});

test('AC-F03-3 (R03): reduzir lotação abaixo do ocupado é rejeitado; aumentar é aceito', async () => {
  const eventId = await makePublishedEvent(ORG_A, { capacity: 2 });
  await createPurchase({ eventId, channel: 'partner', buyerEmail: 'o@x.com', cardNumber: VALID_CARD_APPROVE });

  const base = { name: 'Evento de Teste', startsAt: futureDate(), location: 'Bar do Teste', priceCents: 10000 };
  await assert.rejects(
    () => updateEvent(eventId, ORG_A, { ...base, capacity: 0 }),
    (err) => err instanceof ValidationError, // lotação < 1
  );
  // 1 ocupada; reduzir para 0 já cai em validação; tentar reduzir abaixo do ocupado com valor válido:
  await createPurchase({ eventId, channel: 'partner', buyerEmail: 'o2@x.com', cardNumber: VALID_CARD_APPROVE });
  await assert.rejects(
    () => updateEvent(eventId, ORG_A, { ...base, capacity: 1 }),
    (err) => err instanceof ConflictError, // 2 ocupadas, capacity 1
  );
  // Aumentar é aceito.
  const updated = await updateEvent(eventId, ORG_A, { ...base, capacity: 10 });
  assert.equal(updated.capacityUnits, 10);
});

test('AC-F03-3 (R03): mudança de preço vale só para compras posteriores', async () => {
  const eventId = await makePublishedEvent(ORG_A, { capacity: 5, priceCents: 10000 });
  const t1 = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'p1@x.com', cardNumber: VALID_CARD_APPROVE });
  assert.equal(t1.priceCents, 10000);

  await updateEvent(eventId, ORG_A, { name: 'Evento de Teste', startsAt: futureDate(), location: 'Bar do Teste', capacity: 5, priceCents: 15000 });

  const t2 = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'p2@x.com', cardNumber: VALID_CARD_APPROVE });
  assert.equal(t2.priceCents, 15000, 'nova compra usa o preço novo');
  assert.equal((await getTicket(t1.id))!.priceCents, 10000, 'compra antiga mantém o preço antigo');
});

test('AC-F03-11 (R13): organizador não acessa evento de outro', async () => {
  const eventId = await makePublishedEvent(ORG_A, { capacity: 2 });
  await assert.rejects(() => getOwnedEvent(eventId, ORG_B), (err) => err instanceof ForbiddenError);
  // O próprio dono acessa normalmente.
  const owned = await getOwnedEvent(eventId, ORG_A);
  assert.ok(owned);
});

test('AC-F03-5 (R05): vagas ocupadas = pendentes + confirmados', async () => {
  const eventId = await makePublishedEvent(ORG_A, { capacity: 3 });
  const t = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'v@x.com', cardNumber: VALID_CARD_APPROVE });
  await waitFor(async () => (await getTicket(t.id))!.status === 'confirmed');
  await createPurchase({ eventId, channel: 'partner', buyerEmail: 'v2@x.com', cardNumber: VALID_CARD_APPROVE }); // pendente
  const owned = await getOwnedEvent(eventId, ORG_A);
  assert.equal(owned!.occupied, 2);
  assert.equal(owned!.availableSeats, 1);
});

test.after(async () => {
  await sleep(800);
  await pool.end();
});
