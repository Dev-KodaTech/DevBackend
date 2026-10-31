import { useQuery } from '@tanstack/react-query';
import type { Position } from '../../domain/models';
import { useAppPorts, useSessionController } from '../app-context';
import { blockStateOf, type UseBlockResult } from './block-state';
import { queryKeys } from './query-keys';
import { toQueryFn } from './result-bridge';

/** Posição com a cotação usada nos valores brutos; falha e se recupera sem afetar o saldo. */
export const usePositions = (): UseBlockResult<Position> => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  const query = useQuery({
    queryKey: queryKeys.positions,
    queryFn: toQueryFn(() => ports.investment.listPositions(), { session: sessionController }),
  });
  return {
    state: blockStateOf(query.data, query.error),
    refresh: () => {
      void query.refetch();
    },
  };
};
