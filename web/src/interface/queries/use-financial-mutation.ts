import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useRef } from 'react';
import type { ApiError } from '../../application/api-error';
import type { Money } from '../../domain/money';
import type { FINANCIAL_MUTATION_KEYS } from '../session/session-controller';
import { setBalance } from './use-balance';

export type FinancialMutationKey = readonly [(typeof FINANCIAL_MUTATION_KEYS)[number]];

/** Estado de uma operação financeira (data-model.md §5). */
export type FinancialMutationState<T> =
  | { readonly status: 'idle' }
  | { readonly status: 'pending' }
  | { readonly status: 'success'; readonly result: T }
  | { readonly status: 'refused'; readonly error: ApiError }
  | { readonly status: 'unknown' };

export interface FinancialMutationOptions<I, T extends { readonly balance: Money }> {
  readonly mutationKey: FinancialMutationKey;
  readonly mutationFn: (input: I) => Promise<T>;
  /** Consultas cujos dados mudam com a operação, reconsultadas após o sucesso. */
  readonly invalidate: readonly QueryKey[];
}

export interface UseFinancialMutationResult<I, T> {
  readonly state: FinancialMutationState<T>;
  /** Envia a operação; ignorado enquanto outra está pendente (FR-051). */
  readonly mutate: (input: I) => void;
  /** Volta a `idle` para uma nova operação. */
  readonly reset: () => void;
}

// Sem resposta (rede/timeout após o envio) ou sessão expirada com a operação pendente: não se
// sabe se a API a processou, então nunca há reenvio (FR-052, data-model.md §5).
const isOutcomeUnknown = (error: ApiError): boolean =>
  error.kind === 'OutcomeUnknown' || error.kind === 'Unauthenticated';

export const useFinancialMutation = <I, T extends { readonly balance: Money }>({
  mutationKey,
  mutationFn,
  invalidate,
}: FinancialMutationOptions<I, T>): UseFinancialMutationResult<I, T> => {
  const queryClient = useQueryClient();
  // `isPending` só muda no próximo render; a ref barra o segundo clique antes dele.
  const inFlight = useRef(false);

  const mutation = useMutation({
    mutationKey,
    mutationFn,
    retry: 0,
    // Nas opções (e não no `mutate()`) para rodar mesmo se a tela já tiver sido desmontada.
    onSuccess: (result) => {
      setBalance(queryClient, result.balance);
      for (const queryKey of invalidate) void queryClient.invalidateQueries({ queryKey });
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  const mutate = (input: I): void => {
    if (inFlight.current || mutation.isPending) return;
    inFlight.current = true;
    mutation.mutate(input);
  };

  const reset = (): void => {
    mutation.reset();
  };

  const state = ((): FinancialMutationState<T> => {
    switch (mutation.status) {
      case 'idle':
        return { status: 'idle' };
      case 'pending':
        return { status: 'pending' };
      case 'success':
        return { status: 'success', result: mutation.data };
      case 'error':
        return isOutcomeUnknown(mutation.error)
          ? { status: 'unknown' }
          : { status: 'refused', error: mutation.error };
    }
  })();

  return { state, mutate, reset };
};
