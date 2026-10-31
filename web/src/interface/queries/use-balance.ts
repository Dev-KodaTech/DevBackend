import { useQuery, type QueryClient } from '@tanstack/react-query';
import type { ApiError } from '../../application/api-error';
import type { Money } from '../../domain/money';
import { useAppPorts, useSessionController } from '../app-context';
import { queryKeys } from './query-keys';
import { toQueryFn } from './result-bridge';

/** Estado do saldo do cabeçalho; `stale` nunca é exibido como valor atual (FR-014). */
export type BalanceState =
  | { readonly status: 'loading' }
  | { readonly status: 'current'; readonly balance: Money }
  | { readonly status: 'stale'; readonly balance: Money; readonly error: ApiError }
  | { readonly status: 'unavailable'; readonly error: ApiError };

export interface UseBalanceResult {
  readonly state: BalanceState;
  /** Refaz só a consulta de saldo. */
  readonly refetch: () => void;
}

export const useBalance = (): UseBalanceResult => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  const query = useQuery({
    queryKey: queryKeys.balance,
    queryFn: toQueryFn(() => ports.wallet.getBalance(), { session: sessionController }),
    staleTime: 0,
  });

  const refetch = (): void => {
    void query.refetch();
  };

  const balance = query.data?.balance;
  if (query.error !== null) {
    return {
      state:
        balance === undefined
          ? { status: 'unavailable', error: query.error }
          : { status: 'stale', balance, error: query.error },
      refetch,
    };
  }
  return {
    state: balance === undefined ? { status: 'loading' } : { status: 'current', balance },
    refetch,
  };
};

/** Grava o saldo devolvido por depósito, compra ou venda, sem nova consulta (FR-013). */
export const setBalance = (queryClient: QueryClient, balance: Money): void => {
  queryClient.setQueryData(queryKeys.balance, { balance });
};
