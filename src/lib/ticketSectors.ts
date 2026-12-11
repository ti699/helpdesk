export const TICKET_SECTORS = ['TI', 'Marketing', 'RH', 'Financeiro', 'Operações'] as const;

export type TicketSector = typeof TICKET_SECTORS[number];
