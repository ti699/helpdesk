import { supabase } from '@/integrations/supabase/client';

export type TicketStatus = 'aberto' | 'em_andamento' | 'aguardando_resposta' | 'resolvido' | 'fechado';
export type TicketPriority = 'baixa' | 'media' | 'alta' | 'critica';

export const isTrelloCardUrl = (value: string | null): value is string => {
  if (!value) return false;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      (url.hostname === 'trello.com' || url.hostname.endsWith('.trello.com'));
  } catch {
    return false;
  }
};

type TicketActionName =
  | 'create_ticket'
  | 'edit_ticket'
  | 'add_message'
  | 'update_status'
  | 'update_priority'
  | 'start_service'
  | 'finish_service'
  | 'update_asset_service'
  | 'submit_feedback'
  | 'record_no_reopen_feedback'
  | 'reopen_ticket_from_feedback';

export type NoReopenFeedbackOutcome = 'other_department' | 'not_resolved_no_reopen';

interface TicketActionResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface CreateTicketPayload {
  titulo: string;
  descricao: string;
  tipo: string;
  categoria: string;
  prioridade: TicketPriority;
  destinationSector?: string;
  solicitanteEmail?: string;
  assetId?: string;
  anexos: {
    imagens: string[];
    arquivos: string[];
    audio: string | null;
  };
}

export interface CreateTicketResult {
  ticket: {
    id: string;
    protocolo: string;
  };
}

export interface EditTicketPayload {
  ticketId: string;
  tipo: string;
  destinationSector: string | null;
  titulo?: string;
  descricao?: string;
  categoria?: string;
}

const invokeTicketAction = async <T>(
  action: TicketActionName,
  payload: Record<string, unknown>,
): Promise<T> => {
  const { data, error } = await supabase.functions.invoke<TicketActionResult<T>>('ticket-actions', {
    body: { action, payload },
  });

  if (error) {
    let message = error.message || 'Não foi possível executar a ação do ticket';

    if (error.context instanceof Response) {
      const responseBody = await error.context.clone().text();

      if (responseBody.trim()) {
        try {
          const details = JSON.parse(responseBody) as { error?: unknown; message?: unknown };
          if (typeof details.error === 'string') {
            message = details.error;
          } else if (typeof details.message === 'string') {
            message = details.message;
          }
        } catch {
          message = responseBody.slice(0, 500);
        }
      }
    }

    throw new Error(message);
  }

  if (!data?.success) {
    throw new Error(data?.error || 'Não foi possível executar a ação do ticket');
  }

  return data.data as T;
};

export const createTicket = (payload: CreateTicketPayload) =>
  invokeTicketAction<CreateTicketResult>('create_ticket', payload as unknown as Record<string, unknown>);

export const editTicket = (payload: EditTicketPayload) =>
  invokeTicketAction<{ ok: boolean }>('edit_ticket', payload as unknown as Record<string, unknown>);

export const addTicketMessage = (ticketId: string, message: string) =>
  invokeTicketAction<{ ok: boolean }>('add_message', { ticketId, message });

export const updateTicketStatus = (ticketId: string, status: TicketStatus) =>
  invokeTicketAction<{ ok: boolean; unchanged?: boolean; status?: TicketStatus }>('update_status', {
    ticketId,
    status,
  });

export const updateTicketPriority = (ticketId: string, priority: TicketPriority) =>
  invokeTicketAction<{ ok: boolean; prioridade: TicketPriority }>('update_priority', {
    ticketId,
    priority,
  });

export const startTicketService = (
  ticketId: string,
  payload: {
    executorIds: string[];
    startedAt?: string;
    notes?: string;
  },
) =>
  invokeTicketAction<{ ok: boolean; session: { id: string; started_at: string } }>('start_service', {
    ticketId,
    ...payload,
  });

export const finishTicketService = (
  ticketId: string,
  payload: {
    finishedAt?: string;
    notes?: string;
  },
) =>
  invokeTicketAction<{ ok: boolean; status: TicketStatus; finished_at: string }>('finish_service', {
    ticketId,
    ...payload,
  });

export const reopenTicketFromFeedback = (ticketId: string, reason?: string) =>
  invokeTicketAction<{ ok: boolean; status: TicketStatus }>('reopen_ticket_from_feedback', {
    ticketId,
    reason,
  });

export const submitTicketFeedback = (ticketId: string, rating: number, comment?: string) =>
  invokeTicketAction<{ ok: boolean; status: TicketStatus }>('submit_feedback', {
    ticketId,
    rating,
    comment,
  });

export const recordTicketNoReopenFeedback = (ticketId: string, outcome: NoReopenFeedbackOutcome) =>
  invokeTicketAction<{ ok: boolean; status: TicketStatus }>('record_no_reopen_feedback', {
    ticketId,
    outcome,
  });

export const updateTicketAssetService = (
  ticketId: string,
  payload: { diagnosis?: string; estimatedCost?: number | null; finalCost?: number | null; returned?: boolean },
) => invokeTicketAction<{ ok: boolean }>('update_asset_service', { ticketId, ...payload });
