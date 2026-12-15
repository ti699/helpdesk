type TicketRole = 'solicitante' | 'agente_ti' | 'agente_manutencao' | 'admin';

interface EditableTicketAccess {
  status: string | null;
  solicitante_id: string | null;
  agente_id: string | null;
  tipo: string | null;
  destination_sector: string | null;
}

export const canEditOpenTicket = (
  ticket: EditableTicketAccess,
  userId: string | undefined,
  role: TicketRole | null,
  profileSector: string | null | undefined,
) => {
  if (!userId || ticket.status !== 'aberto') return false;
  if (role === 'admin' || ticket.solicitante_id === userId || ticket.agente_id === userId) return true;
  if (role !== 'agente_ti' && role !== 'agente_manutencao') return false;

  const normalize = (value: string | null | undefined) => (value || '').trim().toLocaleLowerCase();
  const sector = normalize(profileSector);
  if (sector && [ticket.destination_sector, ticket.tipo].some((value) => normalize(value) === sector)) {
    return true;
  }

  return (role === 'agente_ti' && ticket.tipo === 'TI') ||
    (role === 'agente_manutencao' && ticket.tipo === 'Manutenção predial');
};
