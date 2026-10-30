import { MutationCache, QueryCache, QueryClient, matchQuery } from '@tanstack/react-query';
import { isRetryable, type ApiError } from '../../application/api-error';
import { isFinancialMutationKey } from '../session/session-controller';
import { queryKeys } from './query-keys';

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError;
  }
}

export type UnauthenticatedOrigin = 'query' | 'financial-mutation';

export interface QueryClientOptions {
  readonly onUnauthenticated: (input: { origin: UnauthenticatedOrigin }) => void;
}

export const createQueryClient = ({ onUnauthenticated }: QueryClientOptions): QueryClient => {
  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        if (error.kind === 'Unauthenticated') onUnauthenticated({ origin: 'query' });
      },
      // Cada cotação nova reconsulta a posição, cujos valores dependem dela (FR-033).
      onSuccess: (_data, query) => {
        if (matchQuery({ queryKey: queryKeys.quoteCurrent, exact: true }, query)) {
          void queryClient.invalidateQueries(
            { queryKey: queryKeys.positions },
            { cancelRefetch: false },
          );
        }
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _result, mutation) => {
        if (error.kind !== 'Unauthenticated') return;
        const isFinancial = isFinancialMutationKey(mutation.options.mutationKey);
        onUnauthenticated({ origin: isFinancial ? 'financial-mutation' : 'query' });
      },
    }),
    defaultOptions: {
      queries: { retry: (failureCount, error) => failureCount < 1 && isRetryable(error) },
      mutations: { retry: 0 },
    },
  });
  return queryClient;
};
