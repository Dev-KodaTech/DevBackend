import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { StatementFilter } from '../../application/ports';
import type { Statement } from '../../domain/models';
import { useAppPorts, useSessionController } from '../app-context';
import { blockStateOf, type UseBlockResult } from './block-state';
import { queryKeys } from './query-keys';
import { toQueryFn } from './result-bridge';

/** Extrato do período; ao trocar o filtro a lista anterior fica visível até a nova chegar. */
export const useStatement = (filter: StatementFilter): UseBlockResult<Statement> => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  const query = useQuery({
    queryKey: queryKeys.statement(filter),
    queryFn: toQueryFn(() => ports.statement.list(filter), { session: sessionController }),
    placeholderData: keepPreviousData,
  });
  return {
    state: blockStateOf(query.data, query.error),
    refresh: () => {
      void query.refetch();
    },
  };
};
