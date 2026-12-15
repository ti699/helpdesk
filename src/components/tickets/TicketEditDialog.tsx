import { useState } from 'react';
import { Loader2, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { editTicket } from '@/lib/ticketActions';
import { noDestinationSector } from '@/lib/ticketSectors';
import { TicketTypeSelect } from '@/components/tickets/TicketTypeSelect';
import { TicketSectorSelect } from '@/components/tickets/TicketSectorSelect';

const getTicketSector = (ticket: EditableTicket) => {
  if (ticket.destination_sector) return ticket.destination_sector;
  return ticket.tipo === 'Manutenção predial' ? 'Manutenção' : ticket.tipo || 'TI';
};

export interface EditableTicket {
  id: string;
  titulo?: string;
  descricao?: string;
  tipo: string | null;
  categoria?: string | null;
  destination_sector: string | null;
}

interface TicketEditDialogProps {
  ticket: EditableTicket;
  canEdit: boolean;
  onSaved: () => Promise<void>;
  compact?: boolean;
  routingOnly?: boolean;
}

export function TicketEditDialog({ ticket, canEdit, onSaved, compact = false, routingOnly = false }: TicketEditDialogProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    titulo: ticket.titulo || '',
    descricao: ticket.descricao || '',
    tipo: ticket.tipo || '',
    categoria: ticket.categoria || '',
    destinationSector: ticket.destination_sector || noDestinationSector,
    sectorSelection: getTicketSector(ticket),
  });

  const openDialog = () => {
    setForm({
      titulo: ticket.titulo || '',
      descricao: ticket.descricao || '',
      tipo: ticket.tipo || '',
      categoria: ticket.categoria || '',
      destinationSector: ticket.destination_sector || noDestinationSector,
      sectorSelection: getTicketSector(ticket),
    });
    setOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const routing = {
        ticketId: ticket.id,
        tipo: form.tipo.trim(),
        destinationSector: form.destinationSector === noDestinationSector ? null : form.destinationSector,
      };
      if (routingOnly) {
        const selectedSector = form.sectorSelection.trim();
        const normalizedSector = selectedSector.toLocaleLowerCase();
        const isMaintenanceSector = normalizedSector === 'manutenção' || normalizedSector === 'manutenção predial';
        const isTiSector = normalizedSector === 'ti';
        await editTicket({
          ticketId: ticket.id,
          tipo: isMaintenanceSector
            ? 'Manutenção predial'
            : isTiSector ? 'TI' : form.tipo.trim() || 'TI',
          destinationSector: isTiSector || isMaintenanceSector ? null : selectedSector,
        });
      } else {
        await editTicket({
          ...routing,
          titulo: form.titulo.trim(),
          descricao: form.descricao.trim(),
          categoria: form.categoria.trim(),
        });
      }
      await onSaved();
      toast({ title: 'Chamado atualizado', description: 'As alterações foram registradas no histórico e encaminhadas ao setor responsável.' });
      setOpen(false);
    } catch (error) {
      console.error('Error editing ticket:', error);
      toast({
        title: 'Erro ao editar chamado',
        description: error instanceof Error ? error.message : 'Não foi possível salvar as alterações',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!canEdit) return null;

  return (
    <>
      <Button variant="outline" size={compact ? 'icon' : 'sm'} onClick={openDialog} title="Editar setor do chamado" aria-label="Editar setor do chamado">
        <Pencil className={compact ? 'h-4 w-4' : 'mr-1 h-4 w-4'} />
        {!compact && 'Editar Chamado'}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar Chamado</DialogTitle>
            <DialogDescription>
              {routingOnly
                ? 'Selecione o setor de atendimento. As mudanças serão registradas e sincronizadas com o Hub.'
                : 'As alterações serão registradas no histórico e encaminhadas para o setor responsável.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
              {!routingOnly && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor={`edit-ticket-title-${ticket.id}`}>Título</Label>
                    <Input id={`edit-ticket-title-${ticket.id}`} required minLength={5} maxLength={100} value={form.titulo} onChange={(event) => setForm((current) => ({ ...current, titulo: event.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`edit-ticket-description-${ticket.id}`}>Descrição</Label>
                    <Textarea id={`edit-ticket-description-${ticket.id}`} required minLength={10} maxLength={2000} className="min-h-32" value={form.descricao} onChange={(event) => setForm((current) => ({ ...current, descricao: event.target.value }))} />
                  </div>
                </>
              )}
            {routingOnly ? (
              <div className="space-y-2">
                <Label htmlFor={`edit-ticket-sector-${ticket.id}`}>Setor de atendimento</Label>
                <TicketSectorSelect
                  id={`edit-ticket-sector-${ticket.id}`}
                  value={form.sectorSelection}
                  onValueChange={(sectorSelection) => setForm((current) => ({ ...current, sectorSelection }))}
                />
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={`edit-ticket-type-${ticket.id}`}>Setor de atendimento</Label>
                  <TicketTypeSelect id={`edit-ticket-type-${ticket.id}`} value={form.tipo} onValueChange={(tipo) => setForm((current) => ({ ...current, tipo }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`edit-ticket-sector-${ticket.id}`}>Setor de destino</Label>
                  <TicketSectorSelect
                    id={`edit-ticket-sector-${ticket.id}`}
                    value={form.destinationSector}
                    onValueChange={(destinationSector) => setForm((current) => ({ ...current, destinationSector }))}
                    includeNoSector
                  />
                </div>
              </div>
            )}
            {!routingOnly && (
              <div className="space-y-2">
                <Label htmlFor={`edit-ticket-category-${ticket.id}`}>Causa/Categoria</Label>
                <Input id={`edit-ticket-category-${ticket.id}`} maxLength={120} value={form.categoria} onChange={(event) => setForm((current) => ({ ...current, categoria: event.target.value }))} />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancelar</Button>
            <Button type="button" onClick={save} disabled={
              saving ||
              (routingOnly ? !form.sectorSelection.trim() : !form.tipo.trim()) ||
              form.tipo.trim().length > 120 ||
              form.sectorSelection.length > 120 ||
              (form.destinationSector !== noDestinationSector && form.destinationSector.length > 120) ||
              (!routingOnly && (
                form.titulo.trim().length < 5 ||
                form.titulo.trim().length > 100 ||
                form.descricao.trim().length < 10 ||
                form.descricao.trim().length > 2000 ||
                !form.categoria.trim()
              ))
            }>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
