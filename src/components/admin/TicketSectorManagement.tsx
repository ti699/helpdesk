import { useEffect, useState } from 'react';
import { Building2, Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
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
          <CardDescription>As opções cadastradas ficam disponíveis no menu de setor da edição de chamados.</CardDescription>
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
              {sectors.map((sector) => (
                <li key={sector.id} className="px-4 py-3 text-sm">{sector.name}</li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
