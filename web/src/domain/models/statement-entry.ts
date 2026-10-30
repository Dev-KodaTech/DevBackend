import type { BitcoinAmount } from '../bitcoin-amount';
import type { Money } from '../money';
import type { CivilDate } from './civil-date';

export const STATEMENT_ENTRY_TYPES = ['DEPOSIT', 'PURCHASE', 'REDEMPTION', 'REINVESTMENT'] as const;

export type StatementEntryType = (typeof STATEMENT_ENTRY_TYPES)[number];

export interface StatementEntry {
  readonly id: string;
  readonly type: StatementEntryType;
  readonly amount: Money;
  /** `null` em depósito. */
  readonly btcAmount: BitcoinAmount | null;
  /** `null` em depósito. */
  readonly price: Money | null;
  readonly occurredAt: Date;
}

export interface Statement {
  /** Período efetivamente aplicado pela API (não o digitado). */
  readonly from: CivilDate;
  readonly to: CivilDate;
  /** Ordem da API: `occurredAt` ASC, `id` ASC. */
  readonly entries: readonly StatementEntry[];
}
