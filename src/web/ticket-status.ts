import type { TicketStatus } from '../domain/purchases.js';

const LABELS: Record<TicketStatus, string> = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  declined: 'Recusado',
  cancelled: 'Cancelado',
  refunded: 'Estornado',
};

export function ticketStatusLabel(status: TicketStatus): string {
  return LABELS[status];
}
