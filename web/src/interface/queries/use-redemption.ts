import type { RedemptionResult } from '../../domain/models';
import type { Money } from '../../domain/money';
import { useAppPorts, useSessionController } from '../app-context';
import { queryKeys } from './query-keys';
import { toMutationFn } from './result-bridge';
import { useFinancialMutation, type UseFinancialMutationResult } from './use-financial-mutation';

export const useRedemption = (): UseFinancialMutationResult<
  { amount: Money },
  RedemptionResult
> => {
  const ports = useAppPorts();
  const sessionController = useSessionController();
  return useFinancialMutation({
    mutationKey: ['redemption'],
    mutationFn: toMutationFn((input: { amount: Money }) => ports.investment.redeem(input), {
      session: sessionController,
    }),
    invalidate: [queryKeys.positions, queryKeys.statementAll, queryKeys.volumeDaily],
  });
};
