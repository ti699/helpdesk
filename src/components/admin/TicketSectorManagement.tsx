import { useEffect, useState } from 'react';
import { Building2, Loader2, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface TicketSector {
  id: string;
  name: string;
  created_at: string;
}

export function TicketSectorManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sectors, setSectors] = useState<TicketSector[]>([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [sectorToDelete, setSectorToDelete] = useState<TicketSector | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const fetchSectors = async () => {
      const { data, error } = await supabase
        .from('ticket_sectors')
        .select('id, name, created_at')
        .order('name', { ascending: true });

      if (error) {
        console.error('Error fetching ticket sectors:', error);
        toast({
          title: 'Erro ao carregar setores',
          description: 'Não foi possível carregar os setores cadastrados.',
          variant: 'destructive',
        });
      } else {
        setSectors(data);
      }
      setLoading(false);
    };

    void fetchSectors();
  }, [toast]);

  const createSector = async (event: React.FormEvent) => {
    event.preventDefault();
    const sectorName = name.trim();
    if (!sectorName || sectorName.length > 120) {
      toast({
        title: 'Nome de setor inválido',
        description: 'Informe um nome com até 120 caracteres.',
        variant: 'destructive',
      });
      return;
    }

    setCreating(true);
    try {
      const { data, error } = await supabase
        .from('ticket_sectors')
        .insert({ name: sectorName, created_by: user?.id || null })
        .select('id, name, created_at')
        .single();

      if (error) throw error;
      setSectors((current) => [...current, data].sort((left, right) => left.name.localeCompare(right.name, 'pt-BR')));
      setName('');
      toast({ title: 'Setor adicionado', description: 'Ele já está disponível para edição de chamados.' });
    } catch (error) {
      console.error('Error creating ticket sector:', error);
      toast({
        title: 'Não foi possível adicionar o setor',
        description: 'Verifique se já existe um setor com esse nome.',
        variant: 'destructive',
      });
    } finally {
      setCreating(false);
    }
  };

  const startEditing = (sector: TicketSector) => {
    setEditingId(sector.id);
    setEditName(sector.name);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditName('');
  };

  const updateSector = async (sector: TicketSector) => {
    const updatedName = editName.trim();
    if (!updatedName || updatedName.length > 120) {
      toast({
        title: 'Nome de setor inválido',
        description: 'Informe um nome com até 120 caracteres.',
        variant: 'destructive',
      });
      return;
    }

    setSavingId(sector.id);
    try {
      const { data, error } = await supabase
        .from('ticket_sectors')
        .update({ name: updatedName })
        .eq('id', sector.id)
        .select('id, name, created_at')
        .single();

      if (error) throw error;
      setSectors((current) => current
        .map((item) => item.id === sector.id ? data : item)
        .sort((left, right) => left.name.localeCompare(right.name, 'pt-BR')));
      cancelEditing();
      toast({
        title: 'Setor atualizado',
        description: 'Chamados existentes mantêm o nome de destino já registrado.',
      });
    } catch (error) {
      console.error('Error updating ticket sector:', error);
      toast({
        title: 'Não foi possível atualizar o setor',
        description: 'Verifique se já existe um setor com esse nome.',
        variant: 'destructive',
      });
    } finally {
      setSavingId(null);
    }
  };

  const removeSector = async () => {
    if (!sectorToDelete) return;

    setDeleting(true);
    try {
      const { error } = await supabase
        .from('ticket_sectors')
        .delete()
        .eq('id', sectorToDelete.id);

      if (error) throw error;
      setSectors((current) => current.filter((item) => item.id !== sectorToDelete.id));
      toast({
        title: 'Setor excluído',
        description: 'Chamados existentes mantêm o nome de destino já registrado.',
      });
      setSectorToDelete(null);
    } catch (error) {
      console.error('Error deleting ticket sector:', error);
      toast({
        title: 'Não foi possível excluir o setor',
        description: error instanceof Error ? error.message : 'Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Setores de atendimento
          </CardTitle>
          <CardDescription>
            Cadastre setores que poderão ser selecionados ao editar e encaminhar chamados.
            Os tipos de abertura continuam limitados a TI e Manutenção.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={createSector} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="ticket-sector-name">Nome do setor</Label>
              <Input
                id="ticket-sector-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={120}
                placeholder="Ex.: Recursos Humanos"
                required
              />
            </div>
            <Button type="submit" disabled={creating || !name.trim()}>
              {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              Adicionar setor
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Setores cadastrados</CardTitle>
          <CardDescription>Edite os nomes ou exclua opções. Chamados existentes mantêm o nome de destino já registrado.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => <Skeleton key={item} className="h-12 w-full" />)}
            </div>
          ) : sectors.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhum setor cadastrado.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {sectors.map((sector) => {
                const isEditing = editingId === sector.id;
                const isSaving = savingId === sector.id;

                return (
                  <li key={sector.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    {isEditing ? (
                      <>
                        <Input
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                          maxLength={120}
                          aria-label={`Nome do setor ${sector.name}`}
                          disabled={isSaving}
                        />
                        <div className="flex gap-2 sm:shrink-0">
                          <Button size="sm" onClick={() => void updateSector(sector)} disabled={isSaving || !editName.trim()}>
                            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                            <span className="sr-only">Salvar setor</span>
                          </Button>
                          <Button size="sm" variant="outline" onClick={cancelEditing} disabled={isSaving} aria-label="Cancelar edição">
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="text-sm">{sector.name}</span>
                        <div className="flex gap-2 sm:shrink-0">
                          <Button size="sm" variant="outline" onClick={() => startEditing(sector)} aria-label={`Editar setor ${sector.name}`}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setSectorToDelete(sector)} aria-label={`Excluir setor ${sector.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={sectorToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setSectorToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir setor?</AlertDialogTitle>
            <AlertDialogDescription>
              O setor “{sectorToDelete?.name}” será removido das opções de edição. Chamados existentes mantêm o nome de destino já registrado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void removeSector();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Excluir setor
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
