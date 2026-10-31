import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { DailyVolume } from '../../domain/models';
import { useAppPorts, useSessionController } from '../app-context';
import { blockStateOf, type UseBlockResult } from './block-state';
import { queryKeys } from './query-keys';
import { toQueryFn } from './result-bridge';

/** Volume negociado no dia, reconsultado a cada montagem da tela e pelo botão "Atualizar". */
export const useDailyVolume = (): UseBlockResult<DailyVolume> => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  const query = useQuery({
    queryKey: queryKeys.volumeDaily,
    queryFn: toQueryFn(() => ports.investment.getDailyVolume(), { session: sessionController }),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });
  return {
    state: blockStateOf(query.data, query.error),
    refresh: () => {
      void query.refetch();
    },
  };
};
