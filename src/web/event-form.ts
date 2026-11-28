import { ValidationError } from '../domain/errors.js';
import type { EventInput } from '../domain/events.js';

export interface EventFormBody {
  name?: string;
  startsAt?: string;
  location?: string;
  capacity?: string;
  price?: string;
}

/** Converte um preço em reais ("150,00" ou "150.00") para centavos. */
export function priceToCents(raw: string | undefined): number {
  if (raw === undefined) return NaN;
  const normalized = raw.trim().replace(/\./g, '').replace(',', '.');
  // aceita também ponto como separador decimal se não houver vírgula
  const value = raw.includes(',') ? Number(normalized) : Number(raw.trim());
  return Math.round(value * 100);
}

/** Lê e valida o formulário de evento, devolvendo um EventInput (R01). */
export function parseEventForm(body: EventFormBody): EventInput {
  const errors: string[] = [];

  const name = (body.name ?? '').trim();
  const location = (body.location ?? '').trim();
  const capacity = Number(body.capacity);
  const priceCents = priceToCents(body.price);
  const startsAt = body.startsAt ? new Date(body.startsAt) : new Date(NaN);

  if (!name) errors.push('Nome é obrigatório.');
  if (!location) errors.push('Local é obrigatório.');
  if (!Number.isInteger(capacity) || capacity < 1) errors.push('Lotação deve ser inteiro ≥ 1.');
  if (!Number.isFinite(priceCents) || priceCents <= 0) errors.push('Preço deve ser maior que zero.');
  if (Number.isNaN(startsAt.getTime())) errors.push('Data/hora de início inválida.');

  if (errors.length > 0) throw new ValidationError(errors);

  return { name, startsAt, location, capacity, priceCents };
}
