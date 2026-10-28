import type { Investment } from '../../modules/investments/domain/investment.js';
import type { LedgerEntry } from '../domain/ledger-entry.js';
import type { Money } from '../domain/money.js';
import type { Result } from '../domain/result.js';
import type { PersistenceFailure, Unauthenticated } from './app-error.js';

export type LockedAccount = {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly balance: Money;
};

export interface FinancialTransaction {
  /** Conta lida após o lock da linha. */
  readonly account: LockedAccount;
  setBalance(balance: Money): Promise<void>;
  appendLedgerEntry(entry: LedgerEntry): Promise<void>;
  /** Próximo valor da sequence `investment_fifo_seq` (posição FIFO da compra). */
  nextFifoSequence(): Promise<bigint>;
  createInvestment(investment: Investment): Promise<void>;
  /** Investimentos ativos da conta travada, ordenados por `fifoSequence` ASC. */
  listActiveInvestments(): Promise<Investment[]>;
  /** Encerra o investimento (`status = CLOSED`, `closedAt`); chamar antes de criar o reinvestimento. */
  closeInvestment(id: string, closedAt: Date): Promise<void>;
}

export interface FinancialUnitOfWork {
  /**
   * Trava a linha da conta e executa `work` em uma transação: commit quando `work` devolve `ok`,
   * rollback quando devolve `err`. Conta inexistente → `Unauthenticated`.
   */
  runForAccount<T, E>(
    accountId: string,
    work: (tx: FinancialTransaction) => Promise<Result<T, E>>,
  ): Promise<Result<T, E | Unauthenticated | PersistenceFailure>>;
}
