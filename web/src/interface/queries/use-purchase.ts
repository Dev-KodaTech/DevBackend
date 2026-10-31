import type { PurchaseResult } from '../../domain/models';
import type { Money } from '../../domain/money';
import { useAppPorts, useSessionController } from '../app-context';
import { queryKeys } from './query-keys';
import { toMutationFn } from './result-bridge';
import { useFinancialMutation, type UseFinancialMutationResult } from './use-financial-mutation';

export const usePurchase = (): UseFinancialMutationResult<{ amount: Money }, PurchaseResult> => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  return useFinancialMutation({
    mutationKey: ['purchase'],
    mutationFn: toMutationFn((input: { amount: Money }) => ports.investment.purchase(input), {
      session: sessionController,
    }),
    invalidate: [queryKeys.positions, queryKeys.statementAll, queryKeys.volumeDaily],
  });
};
