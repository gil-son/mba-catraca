import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db/pool.js';
import { getEventWithSeats } from '../src/domain/events.js';
import { cancelEvent, createPurchase, getTicket } from '../src/domain/purchases.js';
import { PurchaseError } from '../src/domain/errors.js';
import {
  makePublishedEvent,
  waitFor,
  sleep,
  VALID_CARD_APPROVE,
  VALID_CARD_DECLINE,
  VALID_CARD_APPROVE_SLOW,
} from './helpers.js';

const ORG = 'org_a';

test('AC-F03-7 (R07): 30 compras simultâneas em lotação 5 → 5 ok e 25 sold_out (duas rodadas)', async () => {
  for (let round = 0; round < 2; round++) {
    const eventId = await makePublishedEvent(ORG, { capacity: 5, name: `Carga ${round}` });
    const results = await Promise.allSettled(
      Array.from({ length: 30 }, (_, i) =>
        createPurchase({ eventId, channel: 'partner', buyerEmail: `c${i}@x.com`, cardNumber: VALID_CARD_APPROVE }),
      ),
    );
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    const soldOut = results.filter(
      (r) => r.status === 'rejected' && r.reason instanceof PurchaseError && r.reason.code === 'sold_out',
    ).length;
    assert.equal(ok, 5, `rodada ${round}: esperados 5 aceitos`);
    assert.equal(soldOut, 25, `rodada ${round}: esperados 25 sold_out`);

    const ev = await getEventWithSeats(eventId);
    assert.equal(ev!.occupied, 5, 'vagas ocupadas nunca passam da lotação');
    assert.equal(ev!.availableSeats, 0);
  }
});

test('AC-F03-6/8 (R06/R08): compra nasce pendente, confirma com 0001 e ocupa vaga', async () => {
  const eventId = await makePublishedEvent(ORG, { capacity: 2 });
  const t = await createPurchase({ eventId, channel: 'web', buyerUserId: 'part_seed', cardNumber: VALID_CARD_APPROVE });
  assert.equal(t.status, 'pending');

  let ev = await getEventWithSeats(eventId);
  assert.equal(ev!.occupied, 1, 'pendente ocupa vaga');

  const confirmed = await waitFor(async () => (await getTicket(t.id))!.status === 'confirmed');
  assert.ok(confirmed, 'deve confirmar com cartão 0001');
});

test('AC-F03-8 (R08): recusa libera a vaga', async () => {
  const eventId = await makePublishedEvent(ORG, { capacity: 1 });
  const t = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'd@x.com', cardNumber: VALID_CARD_DECLINE });
  assert.equal(t.status, 'pending');

  const declined = await waitFor(async () => (await getTicket(t.id))!.status === 'declined');
  assert.ok(declined, 'deve recusar com cartão 0002');

  const ev = await getEventWithSeats(eventId);
  assert.equal(ev!.availableSeats, 1, 'vaga liberada após recusa');

  // Agora cabe uma compra aprovada.
  const t2 = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'a@x.com', cardNumber: VALID_CARD_APPROVE });
  assert.equal(t2.status, 'pending');
});

test('AC-F03-10 (R11): cancelamento estorna confirmados, cancela pendentes e ignora gateway tardio', async () => {
  const eventId = await makePublishedEvent(ORG, { capacity: 3, priceCents: 15000 });

  const confirmedTicket = await createPurchase({ eventId, channel: 'partner', buyerEmail: 'c@x.com', cardNumber: VALID_CARD_APPROVE });
  await waitFor(async () => (await getTicket(confirmedTicket.id))!.status === 'confirmed');

  // Cartão 0003: aprova devagar (fica pendente por alguns segundos).
  const slowTicket = await createPurchase({ eventId, channel: 'partner', buyerEmail: 's@x.com', cardNumber: VALID_CARD_APPROVE_SLOW });
  assert.equal(slowTicket.status, 'pending');

  await cancelEvent(eventId, ORG);

  assert.equal((await getTicket(confirmedTicket.id))!.status, 'refunded', 'confirmado → estornado');
  assert.equal((await getTicket(slowTicket.id))!.status, 'cancelled', 'pendente → cancelado');

  const ev = await getEventWithSeats(eventId);
  assert.equal(ev!.availableSeats, 0, 'evento cancelado tem 0 vagas disponíveis (R05)');

  // Espera o gateway lento responder e confirma que NÃO muda o status (R11).
  await sleep(3500);
  assert.equal((await getTicket(slowTicket.id))!.status, 'cancelled', 'resposta tardia do gateway é ignorada');
});

test('invalid_request: cartão fora de 16 dígitos não cria ingresso', async () => {
  const eventId = await makePublishedEvent(ORG, { capacity: 1 });
  await assert.rejects(
    () => createPurchase({ eventId, channel: 'partner', buyerEmail: 'x@x.com', cardNumber: '123' }),
    (err) => err instanceof PurchaseError && err.code === 'invalid_request',
  );
});

test('event_not_available: compra em rascunho/inexistente', async () => {
  await assert.rejects(
    () => createPurchase({ eventId: 'evt_inexistente', channel: 'partner', buyerEmail: 'x@x.com', cardNumber: VALID_CARD_APPROVE }),
    (err) => err instanceof PurchaseError && err.code === 'event_not_available',
  );
});

test.after(async () => {
  await sleep(800); // deixa timers rápidos do gateway assentarem antes de fechar o pool
  await pool.end();
});
