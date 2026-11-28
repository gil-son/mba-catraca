import type { EventWithSeats } from '../domain/events.js';

// Seções extras da página de gestão (R04), preenchidas por features posteriores
// (ex.: F06 adiciona painel e check-in) sem precisar editar as rotas do organizador.
export type SectionRenderer = (ev: EventWithSeats) => Promise<string> | string;

export const managementSections: SectionRenderer[] = [];

export async function renderManagementSections(ev: EventWithSeats): Promise<string> {
  const parts = await Promise.all(managementSections.map((fn) => fn(ev)));
  return parts.join('\n');
}
