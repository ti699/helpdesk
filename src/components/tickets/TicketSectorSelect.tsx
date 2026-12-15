import { useEffect, useState } from 'react';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { noDestinationSector } from '@/lib/ticketSectors';

interface TicketSectorSelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  includeNoSector?: boolean;
}

export function TicketSectorSelect({ id, value, onValueChange, includeNoSector = false }: TicketSectorSelectProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [sectors, setSectors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;

    const fetchSectors = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('ticket_sectors')
        .select('name')
        .order('name', { ascending: true });

      if (error) {
        console.error('Error fetching ticket sectors:', error);
        if (active) {
          toast({
            title: 'Erro ao carregar setores',
            description: 'Não foi possível carregar os setores disponíveis.',
            variant: 'destructive',
          });
        }
      } else if (active) {
        setSectors(data.map((sector) => sector.name));
      }

      if (active) setLoading(false);
    };

    void fetchSectors();
    return () => {
      active = false;
    };
  }, [open, toast]);

  const availableSectors = value && value !== noDestinationSector && !sectors.includes(value)
    ? [value, ...sectors]
    : sectors;

  return (
    <Select value={value} onValueChange={onValueChange} open={open} onOpenChange={setOpen}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Selecione um setor" />
      </SelectTrigger>
      <SelectContent>
        {includeNoSector && (
          <SelectGroup>
            <SelectItem value={noDestinationSector}>Sem setor definido</SelectItem>
          </SelectGroup>
        )}
        {loading && (
          <SelectGroup>
            <SelectLabel>Carregando setores...</SelectLabel>
          </SelectGroup>
        )}
        {!loading && availableSectors.length === 0 && (
          <SelectGroup>
            <SelectLabel>Nenhum setor cadastrado</SelectLabel>
          </SelectGroup>
        )}
        {availableSectors.length > 0 && (
          <SelectGroup>
            <SelectLabel>Setores disponíveis</SelectLabel>
            {availableSectors.map((sector) => (
              <SelectItem key={sector} value={sector}>{sector}</SelectItem>
            ))}
          </SelectGroup>
        )}
      </SelectContent>
    </Select>
  );
}
