import { useEffect, useMemo, useState } from 'react';
import { Eye, History, Loader2, Search } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AppHeader } from '@/components/AppHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

interface AuditRecord {
  id: string;
  ticket_id: string;
  changed_by_id: string | null;
  changed_by_name: string;
  action: string;
  changes: Json;
  created_at: string;
}

interface TicketSummary {
  id: string;
  protocolo: string;
  titulo: string;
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

const actionLabels: Record<string, string> = {
  created: 'Criado',
  edited: 'Editado',
  status_changed: 'Status alterado',
};

const formatValue = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') return statusLabels[value] || value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
};

const getChanges = (value: Json): [string, { old: unknown; new: unknown }][] => {
  if (!value || Array.isArray(value) || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([field, change]) => {
    if (!change || Array.isArray(change) || typeof change !== 'object' || !('old' in change) || !('new' in change)) {
      return [];
    }
    return [[field, { old: change.old ?? null, new: change.new ?? null }]] as [string, { old: unknown; new: unknown }][];
  });
};

const getDescription = (record: AuditRecord): string => {
  const changes = getChanges(record.changes);
  if (record.action === 'created') return 'Chamado criado';
  if (changes.length === 0) return 'Registro de alteração';
  return changes.map(([field, change]) => {
    const label = fieldLabels[field] || field;
    return `${label}: ${formatValue(change.old)} → ${formatValue(change.new)}`;
  }).join(' · ');
};

export default function TicketHistory() {
  const { toast } = useToast();
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [tickets, setTickets] = useState<Record<string, TicketSummary>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchHistory = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('ticket_audit_history')
        .select('id, ticket_id, changed_by_id, changed_by_name, action, changes, created_at')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });

      if (error) {
        console.error('Error fetching ticket history:', error);
        if (active) {
          toast({
            title: 'Erro ao carregar histórico',
            description: error.message,
            variant: 'destructive',
          });
        }
        if (active) setLoading(false);
        return;
      }

      const auditRecords = (data || []) as AuditRecord[];
      if (!active) return;
      setRecords(auditRecords);

      const ticketIds = [...new Set(auditRecords.map((record) => record.ticket_id))];
      if (ticketIds.length === 0) {
        setTickets({});
        setLoading(false);
        return;
      }

      const { data: ticketData, error: ticketError } = await supabase
        .from('tickets')
        .select('id, protocolo, titulo')
        .in('id', ticketIds);

      if (!active) return;
      if (ticketError) {
        console.error('Error fetching ticket summaries:', ticketError);
        toast({
          title: 'Erro ao identificar chamados',
          description: ticketError.message,
          variant: 'destructive',
        });
      }
      setTickets(Object.fromEntries((ticketData || []).map((ticket) => [ticket.id, ticket])));
      setLoading(false);
    };

    void fetchHistory();
    const channel = supabase
      .channel('ticket-history-page')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_audit_history' }, () => {
        void fetchHistory();
      })
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [toast]);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return records;
    return records.filter((record) => {
      const ticket = tickets[record.ticket_id];
      return [
        record.created_at,
        record.id,
        record.ticket_id,
        ticket?.id,
        ticket?.protocolo,
        ticket?.titulo,
        actionLabels[record.action] || record.action,
        getDescription(record),
        record.changed_by_name,
      ].some((value) => value?.toLowerCase().includes(term));
    });
  }, [records, search, tickets]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader title="Histórico" subtitle="Auditoria de chamados" />
      <main className="container flex flex-1 flex-col gap-4 px-3 py-4 sm:px-4">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <History className="h-5 w-5" />
                  Histórico de chamados
                </CardTitle>
                <CardDescription>Registro permanente de criação, edição e mudanças de status.</CardDescription>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar chamado, ação ou usuário..."
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Chamado</TableHead>
                      <TableHead>Ação</TableHead>
                      <TableHead>Descrição / motivo</TableHead>
                      <TableHead>Usuário</TableHead>
                      <TableHead className="w-20 text-right">Detalhes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRecords.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                          Nenhum registro de histórico encontrado.
                        </TableCell>
                      </TableRow>
                    ) : filteredRecords.map((record) => {
                      const ticket = tickets[record.ticket_id];
                      const ticketLabel = ticket
                        ? `${ticket.protocolo} — ${ticket.titulo}`
                        : `${record.ticket_id.slice(0, 8)} — Chamado indisponível`;
                      const changes = getChanges(record.changes);

                      return (
                        <TableRow key={record.id}>
                          <TableCell className="whitespace-nowrap">
                            {format(new Date(record.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                          </TableCell>
                          <TableCell>
                            <div className="max-w-[300px] truncate font-medium" title={ticketLabel}>{ticketLabel}</div>
                            <div className="font-mono text-xs text-muted-foreground">{record.ticket_id}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={record.action === 'status_changed' ? 'secondary' : record.action === 'edited' ? 'outline' : 'default'}>
                              {actionLabels[record.action] || record.action}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <p className="max-w-[420px] whitespace-normal text-sm">{getDescription(record)}</p>
                          </TableCell>
                          <TableCell>{record.changed_by_name}</TableCell>
                          <TableCell className="text-right">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button variant="ghost" size="icon" title="Ver detalhes" aria-label={`Ver detalhes do registro ${record.id}`}>
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                                <DialogHeader>
                                  <DialogTitle>Detalhes do histórico</DialogTitle>
                                  <DialogDescription>Alteração registrada no chamado.</DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4 text-sm">
                                  <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                      <p className="text-muted-foreground">Data</p>
                                      <p className="font-medium">{format(new Date(record.created_at), "dd/MM/yyyy 'às' HH:mm:ss", { locale: ptBR })}</p>
                                    </div>
                                    <div>
                                      <p className="text-muted-foreground">Ação</p>
                                      <Badge variant="outline">{actionLabels[record.action] || record.action}</Badge>
                                    </div>
                                    <div className="sm:col-span-2">
                                      <p className="text-muted-foreground">Chamado</p>
                                      <p className="font-medium">{ticketLabel}</p>
                                      <p className="mt-1 font-mono text-xs text-muted-foreground">{record.ticket_id}</p>
                                    </div>
                                    <div className="sm:col-span-2">
                                      <p className="text-muted-foreground">Usuário</p>
                                      <p className="font-medium">{record.changed_by_name}</p>
                                    </div>
                                  </div>
                                  <div className="rounded-md border p-3">
                                    <p className="mb-2 font-medium">Descrição / motivo</p>
                                    {changes.length === 0 ? (
                                      <p className="text-muted-foreground">Chamado criado</p>
                                    ) : (
                                      <dl className="space-y-2">
                                        {changes.map(([field, change]) => (
                                          <div key={field} className="grid gap-1 sm:grid-cols-[140px_1fr]">
                                            <dt className="font-medium">{fieldLabels[field] || field}</dt>
                                            <dd className="break-words text-muted-foreground">
                                              {formatValue(change.old)} → {formatValue(change.new)}
                                            </dd>
                                          </div>
                                        ))}
                                      </dl>
                                    )}
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
