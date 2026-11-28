import { randomBytes, randomInt } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function randomToken(len: number): string {
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

/** ID com prefixo, ex.: id('evt') -> 'evt_8f2kQ1zX'. */
export function id(prefix: string): string {
  return `${prefix}_${randomToken(8).toLowerCase()}`;
}

/** Código de ingresso usado no check-in: 8 caracteres maiúsculos, único por natureza. */
export function ticketCode(): string {
  return randomToken(8);
}

/** Inteiro aleatório em [min, max] (inclusive). */
export function randBetween(min: number, max: number): number {
  return randomInt(min, max + 1);
}
