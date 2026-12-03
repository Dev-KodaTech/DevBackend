import { states } from '../../i18n/messages';
import { Skeleton } from '../ui/skeleton';

/** Esqueleto com `aria-busy` e rótulo "Carregando {blockName}". */
export function LoadingState({ blockName }: { blockName: string }) {
  return <Skeleton label={states.loadingBlock(blockName)} />;
}
