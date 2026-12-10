import { AppHeader } from '@/components/AppHeader';

export function AssetHeader({ title = 'Controle de Patrimônio', subtitle = 'Gestão integrada de bens' }: { title?: string; subtitle?: string }) {
  return <AppHeader title={title} subtitle={subtitle} />;
}
