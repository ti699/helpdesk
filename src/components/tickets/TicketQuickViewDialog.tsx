import { useEffect, useState } from 'react';
import { ExternalLink, Eye, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { Json } from '@/integrations/supabase/types';
import { supabase } from '@/integrations/supabase/client';
import { getSignedUrl, getSignedUrls } from '@/lib/storage';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { TicketAuditHistory } from '@/components/tickets/TicketAuditHistory';
import { isTrelloCardUrl } from '@/lib/ticketActions';

interface TicketAttachments {
  imagens: string[];
  arquivos: string[];
  audio: string | null;
}

interface QuickComment {
  id: string;
  mensagem: string | null;
  tipo: string;
  created_at: string | null;
  autor: string;
  images: (string | null)[];
  files: (string | null)[];
  audio: string | null;
}

interface QuickViewData {
  ticket: {
    id: string;
    protocolo: string;
    titulo: string;
    descricao: string;
    status: string;
    prioridade: string;
    tipo: string | null;
    categoria: string | null;
    setor: string | null;
    destination_sector: string | null;
    trello_card_url: string | null;
    solicitante_id: string;
    agente_id: string | null;
    created_at: string;
    anexos: Json | null;
  };
  requester: string;
  assignee: string | null;
  images: (string | null)[];
  files: (string | null)[];
  audio: string | null;
  comments: QuickComment[];
}

const emptyAttachments: TicketAttachments = { imagens: [], arquivos: [], audio: null };

const parseAttachments = (value: Json | null): TicketAttachments => {
  if (!value || Array.isArray(value) || typeof value !== 'object') return emptyAttachments;
  const images = value.imagens;
  const files = value.arquivos;
  const audio = value.audio;
  return {
    imagens: Array.isArray(images) ? images.filter((item): item is string => typeof item === 'string') : [],
    arquivos: Array.isArray(files) ? files.filter((item): item is string => typeof item === 'string') : [],
    audio: typeof audio === 'string' ? audio : null,
  };
};

const attachmentLinks = (images: (string | null)[], files: (string | null)[]) => (
  <div className="space-y-2">
    {images.map((url, index) => url && (
      <a key={`image-${index}`} href={url} target="_blank" rel="noreferrer" className="block text-sm text-primary underline">
        Imagem {index + 1}
      </a>
    ))}
    {files.map((url, index) => url && (
      <a key={`file-${index}`} href={url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-primary underline">
        <FileText className="h-4 w-4" /> Arquivo {index + 1}
      </a>
    ))}
  </div>
);

interface TicketQuickViewDialogProps {
  ticketId: string;
}

export function TicketQuickViewDialog({ ticketId }: TicketQuickViewDialogProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<QuickViewData | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;

    const fetchDetails = async () => {
      setLoading(true);
      setData(null);
      try {
        const [ticketResult, interactionsResult] = await Promise.all([
          supabase.from('tickets').select('*').eq('id', ticketId).single(),
          supabase
            .from('interactions')
            .select('id, mensagem, tipo, created_at, autor_id, anexos')
            .eq('ticket_id', ticketId)
            .order('created_at', { ascending: true }),
        ]);
        if (ticketResult.error) throw ticketResult.error;
        if (interactionsResult.error) throw interactionsResult.error;

        const ticket = ticketResult.data;
        const attachmentData = parseAttachments(ticket.anexos);
        const interactions = interactionsResult.data || [];
        const profileIds = [...new Set([
          ticket.solicitante_id,
          ...(ticket.agente_id ? [ticket.agente_id] : []),
          ...interactions.map((interaction) => interaction.autor_id),
        ])];
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, nome')
          .in('id', profileIds);
        if (profilesError) throw profilesError;
        const namesById = new Map((profiles || []).map((profile) => [profile.id, profile.nome]));

        const [images, files, audio, comments] = await Promise.all([
          getSignedUrls(attachmentData.imagens),
          getSignedUrls(attachmentData.arquivos),
          attachmentData.audio ? getSignedUrl(attachmentData.audio) : Promise.resolve(null),
          Promise.all(interactions.map(async (interaction) => {
            const attachments = parseAttachments(interaction.anexos);
            const [commentImages, commentFiles, commentAudio] = await Promise.all([
              getSignedUrls(attachments.imagens),
              getSignedUrls(attachments.arquivos),
              attachments.audio ? getSignedUrl(attachments.audio) : Promise.resolve(null),
            ]);
            return {
              id: interaction.id,
              mensagem: interaction.mensagem,
              tipo: interaction.tipo,
              created_at: interaction.created_at,
              autor: namesById.get(interaction.autor_id) || 'Usuário',
              images: commentImages,
              files: commentFiles,
              audio: commentAudio,
            };
          })),
        ]);

        if (!active) return;
        setData({
          ticket,
          requester: namesById.get(ticket.solicitante_id) || 'Usuário',
          assignee: ticket.agente_id ? namesById.get(ticket.agente_id) || 'Agente' : null,
          images,
          files,
          audio,
          comments,
        });
      } catch (error) {
        console.error('Error loading ticket quick view:', error);
        if (active) {
          toast({
            title: 'Erro ao carregar chamado',
            description: error instanceof Error ? error.message : 'Não foi possível carregar os detalhes do chamado.',
            variant: 'destructive',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchDetails();
    return () => {
      active = false;
    };
  }, [open, ticketId, toast]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="icon" title="Visualizar chamado" aria-label="Visualizar chamado">
          <Eye className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Visualização do chamado</DialogTitle>
          <DialogDescription>Detalhes, anexos, comentários e histórico de auditoria.</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : data ? (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-lg">{data.ticket.titulo}</CardTitle>
                  <div className="flex gap-2">
                    <Badge variant="outline">{data.ticket.protocolo}</Badge>
                    <Badge>{data.ticket.status.replaceAll('_', ' ')}</Badge>
                    {isTrelloCardUrl(data.ticket.trello_card_url) && (
                      <Button asChild type="button" variant="outline" size="sm">
                        <a href={data.ticket.trello_card_url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Abrir no Trello
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="grid gap-3 sm:grid-cols-2">
                  <p><span className="font-medium">Prioridade:</span> {data.ticket.prioridade}</p>
                  <p><span className="font-medium">Tipo:</span> {data.ticket.tipo || '—'}</p>
                  <p><span className="font-medium">Categoria:</span> {data.ticket.categoria || '—'}</p>
                  <p><span className="font-medium">Setor de destino:</span> {data.ticket.destination_sector || '—'}</p>
                  <p><span className="font-medium">Setor solicitante:</span> {data.ticket.setor || '—'}</p>
                  <p><span className="font-medium">Solicitante:</span> {data.requester}</p>
                  <p><span className="font-medium">Agente atribuído:</span> {data.assignee || 'Não atribuído'}</p>
                  <p><span className="font-medium">Criado em:</span> {format(new Date(data.ticket.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</p>
                </div>
                <div>
                  <h3 className="mb-1 font-medium">Descrição</h3>
                  <p className="whitespace-pre-wrap break-words text-muted-foreground">{data.ticket.descricao}</p>
                </div>
                {(data.images.length > 0 || data.files.length > 0 || data.audio) && (
                  <div>
                    <h3 className="mb-2 font-medium">Anexos do chamado</h3>
                    {attachmentLinks(data.images, data.files)}
                    {data.audio && <audio className="mt-2 w-full" controls src={data.audio}>Seu navegador não suporta áudio.</audio>}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Comentários</CardTitle></CardHeader>
              <CardContent>
                {data.comments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum comentário registrado.</p>
                ) : (
                  <ol className="space-y-4">
                    {data.comments.map((comment) => (
                      <li key={comment.id} className="border-l pl-4">
                        <div className="flex flex-wrap justify-between gap-2">
                          <p className="text-sm font-medium">{comment.autor}</p>
                          {comment.created_at && (
                            <time className="text-xs text-muted-foreground">
                              {format(new Date(comment.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                            </time>
                          )}
                        </div>
                        {comment.mensagem && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{comment.mensagem}</p>}
                        {(comment.images.length > 0 || comment.files.length > 0) && (
                          <div className="mt-2">{attachmentLinks(comment.images, comment.files)}</div>
                        )}
                        {comment.audio && <audio className="mt-2 w-full" controls src={comment.audio}>Seu navegador não suporta áudio.</audio>}
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>

            <TicketAuditHistory ticketId={ticketId} />
          </div>
        ) : (
          !loading && <p className="text-sm text-muted-foreground">Não foi possível carregar os detalhes do chamado.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
