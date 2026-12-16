import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import type { Json } from '@/integrations/supabase/types';

interface TicketAuditRecord {
  id: string;
  action: string;
  changed_by_name: string;
  changes: Json;
  created_at: string;
}

interface TicketAuditChange {
  old: Json;
  new: Json;
}

const fieldLabels: Record<string, string> = {
  titulo: 'Título',
  descricao: 'Descrição',
  tipo: 'Tipo',
  categoria: 'Causa/Categoria',
  setor: 'Setor solicitante',
  destination_sector: 'Setor destino',
  status: 'Status',
  prioridade: 'Prioridade',
  agente_id: 'Agente atribuído',
  trello_card_id: 'Cartão Trello',
  trello_card_url: 'Link do Trello',
  origem: 'Origem',
};

const statusLabels: Record<string, string> = {
  aberto: 'Aberto',
  em_andamento: 'Em andamento',
  aguardando_resposta: 'Aguardando resposta',
  resolvido: 'Resolvido',
  fechado: 'Fechado',
};

const getChanges = (value: Json): [string, TicketAuditChange][] => {
  if (!value || Array.isArray(value) || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([field, change]) => {
    if (!change || Array.isArray(change) || typeof change !== 'object' || !('old' in change) || !('new' in change)) {
      return [];
    }
    return [[field, { old: change.old ?? null, new: change.new ?? null }]];
  });
};

const formatValue = (value: Json) => {
  if (value === null || value === '') return '—';
  if (typeof value === 'string') return statusLabels[value] || value;
  return JSON.stringify(value);
};

interface TicketAuditHistoryProps {
  ticketId: string;
  refreshKey?: number;
}

export function TicketAuditHistory({ ticketId, refreshKey = 0 }: TicketAuditHistoryProps) {
  const { toast } = useToast();
  const [history, setHistory] = useState<TicketAuditRecord[]>([]);

  useEffect(() => {
    const fetchHistory = async () => {
      const { data, error } = await supabase
        .from('ticket_audit_history')
        .select('id, action, changed_by_name, changes, created_at')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true });

      if (error) {
        console.error('Error fetching ticket audit history:', error);
        toast({ title: 'Erro', description: 'Não foi possível carregar o histórico do chamado', variant: 'destructive' });
        return;
      }

      setHistory(data || []);
    };

    void fetchHistory();
    const channel = supabase
      .channel(`ticket-audit-${ticketId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'ticket_audit_history',
        filter: `ticket_id=eq.${ticketId}`,
      }, () => {
        void fetchHistory();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [ticketId, refreshKey, toast]);

  return (
    <Card>
      <CardHeader className="px-3 pb-2 pt-3 sm:px-6 sm:pt-4">
        <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
          <History className="h-4 w-4" />
          Histórico
        </CardTitle>
        <CardDescription className="text-xs">Criação, edições e mudanças de status deste chamado.</CardDescription>
      </CardHeader>
      <CardContent className="px-3 sm:px-6">
        {history.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">Nenhum registro de auditoria disponível.</p>
        ) : (
          <ol className="space-y-4">
            {history.map((record) => (
              <li key={record.id} className="relative border-l pl-4">
                <span className="absolute -left-[5px] top-1 h-2.5 w-2.5 rounded-full bg-primary" />
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="text-sm font-medium">
                    {record.action === 'created' ? 'Chamado criado' : record.action === 'status_changed' ? 'Status alterado' : 'Chamado editado'}
                    <span className="font-normal text-muted-foreground"> por {record.changed_by_name}</span>
                  </p>
                  <time className="text-xs text-muted-foreground">
                    {format(new Date(record.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                  </time>
                </div>
                <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                  {getChanges(record.changes).map(([field, change]) => (
                    <li key={field} className="break-words whitespace-pre-wrap">
                      <span className="font-medium text-foreground">{fieldLabels[field] || field}:</span>{' '}
                      {formatValue(change.old)} → {formatValue(change.new)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
