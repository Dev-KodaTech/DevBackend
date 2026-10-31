import type { DepositResult } from '../../domain/models';
import type { Money } from '../../domain/money';
import { useAppPorts, useSessionController } from '../app-context';
import { queryKeys } from './query-keys';
import { toMutationFn } from './result-bridge';
import { useFinancialMutation, type UseFinancialMutationResult } from './use-financial-mutation';

export const useDeposit = (): UseFinancialMutationResult<{ amount: Money }, DepositResult> => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  return useFinancialMutation({
    mutationKey: ['deposit'],
    mutationFn: toMutationFn((input: { amount: Money }) => ports.wallet.deposit(input), {
      session: sessionController,
    }),
    invalidate: [queryKeys.statementAll],
  });
};
