import type { StatementEntry, StatementEntryType } from './models';
import { addMoney, ZERO_MONEY, type Money } from './money';

export interface TypeTotal {
  readonly count: number;
  readonly amount: Money;
}

/** Quantidade e soma exata (centavos) das movimentações de cada tipo; tipos ausentes zerados. */
export const totalsByType = (
  entries: readonly StatementEntry[],
): Readonly<Record<StatementEntryType, TypeTotal>> => {
  const totals: Record<StatementEntryType, TypeTotal> = {
    DEPOSIT: { count: 0, amount: ZERO_MONEY },
    PURCHASE: { count: 0, amount: ZERO_MONEY },
    REDEMPTION: { count: 0, amount: ZERO_MONEY },
    REINVESTMENT: { count: 0, amount: ZERO_MONEY },
  };
  for (const entry of entries) {
    const current = totals[entry.type];
    totals[entry.type] = {
      count: current.count + 1,
      amount: addMoney(current.amount, entry.amount),
    };
  }
  return totals;
};
