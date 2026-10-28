import type { Investment } from '../../../src/modules/investments/domain/investment.js';
import { unauthenticated } from '../../../src/shared/application/app-error.js';
import type {
  FinancialTransaction,
  FinancialUnitOfWork,
  LockedAccount,
} from '../../../src/shared/application/financial-unit-of-work.js';
import type { LedgerEntry } from '../../../src/shared/domain/ledger-entry.js';
import { Money } from '../../../src/shared/domain/money.js';
import { err, type Result } from '../../../src/shared/domain/result.js';

type AccountInput = { id: string; name?: string; email?: string; balance?: Money };

/**
 * Contas, ledger e investimentos em memória; serializa por conta e descarta as alterações quando
 * `work` falha. Como a sequence do PostgreSQL, a sequência FIFO não volta atrás no rollback.
 */
export class InMemoryFinancialUnitOfWork implements FinancialUnitOfWork {
  private readonly accounts = new Map<string, LockedAccount>();
  private readonly ledger: LedgerEntry[] = [];
  private readonly investments: Investment[] = [];
  private readonly locks = new Map<string, Promise<unknown>>();
  private fifoSequence = 0n;

  addAccount({
    id,
    name = 'Ana Souza',
    email = 'ana@example.com',
    balance = Money.ZERO,
  }: AccountInput): void {
    this.accounts.set(id, { id, name, email, balance });
  }

  balanceOf(accountId: string): Money | undefined {
    return this.accounts.get(accountId)?.balance;
  }

  ledgerOf(accountId: string): LedgerEntry[] {
    return this.ledger.filter((entry) => entry.accountId === accountId);
  }

  get allLedgerEntries(): readonly LedgerEntry[] {
    return this.ledger;
  }

  addInvestment(investment: Investment): void {
    this.investments.push(investment);
  }

  investmentsOf(accountId: string): Investment[] {
    return this.investments.filter((investment) => investment.accountId === accountId);
  }

  runForAccount<T, E>(
    accountId: string,
    work: (tx: FinancialTransaction) => Promise<Result<T, E>>,
  ) {
    const previous = this.locks.get(accountId) ?? Promise.resolve();
    const run = previous.then(() => this.runLocked(accountId, work));
    this.locks.set(
      accountId,
      run.catch(() => undefined),
    );
    return run;
  }

  private async runLocked<T, E>(
    accountId: string,
    work: (tx: FinancialTransaction) => Promise<Result<T, E>>,
  ): Promise<Result<T, E | ReturnType<typeof unauthenticated>>> {
    const account = this.accounts.get(accountId);
    if (account === undefined) return err(unauthenticated());

    let balance = account.balance;
    const staged: LedgerEntry[] = [];
    const stagedInvestments: Investment[] = [];
    const stagedClosings = new Map<string, Date>();
    const tx: FinancialTransaction = {
      account,
      setBalance: (value) => {
        balance = value;
        return Promise.resolve();
      },
      appendLedgerEntry: (entry) => {
        staged.push(entry);
        return Promise.resolve();
      },
      nextFifoSequence: () => {
        this.fifoSequence += 1n;
        return Promise.resolve(this.fifoSequence);
      },
      createInvestment: (investment) => {
        stagedInvestments.push(investment);
        return Promise.resolve();
      },
      listActiveInvestments: () =>
        Promise.resolve(
          this.investmentsOf(accountId)
            .filter((investment) => investment.status === 'ACTIVE')
            .sort((left, right) => Number(left.fifoSequence - right.fifoSequence)),
        ),
      closeInvestment: (id, closedAt) => {
        stagedClosings.set(id, closedAt);
        return Promise.resolve();
      },
    };

    const result = await work(tx);
    if (result.isOk) {
      this.accounts.set(accountId, { ...account, balance });
      this.ledger.push(...staged);
      this.investments.forEach((investment, index) => {
        const closedAt = stagedClosings.get(investment.id);
        if (closedAt !== undefined) {
          this.investments[index] = { ...investment, status: 'CLOSED', closedAt };
        }
      });
      this.investments.push(...stagedInvestments);
    }
    return result;
  }
}
