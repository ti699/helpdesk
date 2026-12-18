import { useEffect, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { noDestinationSector } from '@/lib/ticketSectors';

interface DestinationSectorSelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
}

export function DestinationSectorSelect({ id, value, onValueChange, disabled }: DestinationSectorSelectProps) {
  const { toast } = useToast();
  const [sectors, setSectors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchSectors = async () => {
      const { data, error } = await supabase
        .from('ticket_sectors')
        .select('name')
        .order('name', { ascending: true });

      if (!active) return;
      if (error) {
        console.error('Error fetching destination sectors:', error);
        toast({
          title: 'Erro ao carregar setores',
          description: 'Não foi possível carregar os setores de destino.',
          variant: 'destructive',
        });
      } else {
        setSectors((data || []).map((sector) => sector.name));
      }
      setLoading(false);
    };

    void fetchSectors();
    const channel = supabase
      .channel('destination-sector-options')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ticket_sectors' }, () => {
        void fetchSectors();
      })
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [toast]);

  const availableSectors = value && value !== noDestinationSector && !sectors.includes(value)
    ? [value, ...sectors]
    : sectors;

  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Selecione um setor" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={noDestinationSector}>Sem setor definido</SelectItem>
        {loading && (
          <SelectItem value="__loading" disabled>Carregando setores...</SelectItem>
        )}
        {!loading && availableSectors.length === 0 && (
          <SelectItem value="__empty" disabled>Nenhum setor cadastrado</SelectItem>
        )}
        {availableSectors.map((sector) => (
          <SelectItem key={sector} value={sector}>{sector}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
