import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { HistoryPoint } from '../../domain/models';
import { useAppPorts, useSessionController } from '../app-context';
import { blockStateOf, type UseBlockResult } from './block-state';
import { queryKeys } from './query-keys';
import { toQueryFn } from './result-bridge';

/** Histórico de 24 h, reconsultado a cada montagem da tela e pelo botão "Atualizar". */
export const useQuoteHistory = (): UseBlockResult<HistoryPoint[]> => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  const query = useQuery({
    queryKey: queryKeys.quoteHistory,
    queryFn: toQueryFn(() => ports.quote.getHistory(), { session: sessionController }),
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
