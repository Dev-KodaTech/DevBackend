import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { StatementFilter } from '../../application/ports';
import type { Statement } from '../../domain/models';
import { useAppPorts, useSessionController } from '../app-context';
import { blockStateOf, type UseBlockResult } from './block-state';
import { queryKeys } from './query-keys';
import { toQueryFn } from './result-bridge';

/**
 * Extrato do período; ao trocar o filtro a lista anterior fica visível até a nova chegar e,
 * se a nova consulta falhar (ex.: intervalo inválido), segue visível como `stale` (FR-041).
 */
export const useStatement = (filter: StatementFilter): UseBlockResult<Statement> => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  const query = useQuery({
    queryKey: queryKeys.statement(filter),
    queryFn: toQueryFn(() => ports.statement.list(filter), { session: sessionController }),
    placeholderData: keepPreviousData,
  });
  // `keepPreviousData` só cobre o carregamento: com erro na chave nova o dado some.
  const [lastLoaded, setLastLoaded] = useState<Statement | undefined>(undefined);
  if (query.data !== undefined && query.data !== lastLoaded) setLastLoaded(query.data);
  return {
    state: blockStateOf(query.data ?? lastLoaded, query.error),
    refresh: () => {
      void query.refetch();
    },
  };
};
