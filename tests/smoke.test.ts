import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { isValidCardNumber } from '../src/gateway/gateway.js';
import { hashPassword, verifyPassword } from '../src/security/password.js';

test('health endpoint responde ok', async () => {
  const app = await buildApp();
  const res = await app.inject({ method: 'GET', url: '/health' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { status: 'ok' });
  await app.close();
});

test('validação de cartão exige 16 dígitos', () => {
  assert.equal(isValidCardNumber('4000000000000001'), true);
  assert.equal(isValidCardNumber('123'), false);
  assert.equal(isValidCardNumber('40000000000000011'), false);
  assert.equal(isValidCardNumber('400000000000000a'), false);
  assert.equal(isValidCardNumber(undefined), false);
});

test('hash de senha verifica corretamente', () => {
  const stored = hashPassword('segredo');
  assert.equal(verifyPassword('segredo', stored), true);
  assert.equal(verifyPassword('errado', stored), false);
});
