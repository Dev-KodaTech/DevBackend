import { useQuery } from '@tanstack/react-query';
import type { Quote } from '../../domain/models';
import { useAppPorts, useSessionController } from '../app-context';
import { blockStateOf, type UseBlockResult } from './block-state';
import { queryKeys } from './query-keys';
import { toQueryFn } from './result-bridge';

/**
 * Cotação atual, reconsultada a cada 60 s só com a aba visível e ao voltar o foco (SC-010).
 * Cada sucesso reconsulta a posição (query-client.ts).
 */
export const useCurrentQuote = (): UseBlockResult<Quote> => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  const query = useQuery({
    queryKey: queryKeys.quoteCurrent,
    queryFn: toQueryFn(() => ports.quote.getCurrent(), { session: sessionController }),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  return {
    state: blockStateOf(query.data, query.error),
    refresh: () => {
      void query.refetch();
    },
  };
};
