import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { destinationSectors, noDestinationSector } from '@/lib/ticketSectors';

interface DestinationSectorSelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
}

export function DestinationSectorSelect({ id, value, onValueChange, disabled }: DestinationSectorSelectProps) {
  return (
    <Select value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Selecione um setor" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={noDestinationSector}>Sem setor definido</SelectItem>
        {destinationSectors.map((sector) => (
          <SelectItem key={sector} value={sector}>{sector}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
