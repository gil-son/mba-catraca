import { createEvent, publishEvent, type EventInput } from '../src/domain/events.js';

export function futureDate(days = 40): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Aguarda até `pred` ser verdadeiro, com timeout. */
export async function waitFor(pred: () => Promise<boolean>, timeoutMs = 5000, interval = 50): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await pred()) return true;
    await sleep(interval);
  }
  return false;
}

export async function makePublishedEvent(organizerId: string, overrides: Partial<EventInput> = {}): Promise<string> {
  const input: EventInput = {
    name: overrides.name ?? 'Evento de Teste',
    startsAt: overrides.startsAt ?? futureDate(),
    location: overrides.location ?? 'Bar do Teste',
    capacity: overrides.capacity ?? 5,
    priceCents: overrides.priceCents ?? 10000,
  };
  const ev = await createEvent(organizerId, input);
  await publishEvent(ev.id, organizerId);
  return ev.id;
}

const VALID_CARD_APPROVE = '4000000000000001';
const VALID_CARD_DECLINE = '4000000000000002';
const VALID_CARD_APPROVE_SLOW = '4000000000000003';

export { VALID_CARD_APPROVE, VALID_CARD_DECLINE, VALID_CARD_APPROVE_SLOW };
