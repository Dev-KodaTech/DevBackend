import type { NotificationQueue } from '../../notifications/application/notification-queue.js';
import type { PersistenceFailure, Unauthenticated } from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import type { FinancialUnitOfWork } from '../../../shared/application/financial-unit-of-work.js';
import type { IdGenerator } from '../../../shared/application/id-generator.js';
import type { Logger } from '../../../shared/application/logger.js';
import type { InvalidAmount } from '../../../shared/domain/domain-error.js';
import { LedgerEntry } from '../../../shared/domain/ledger-entry.js';
import { Money } from '../../../shared/domain/money.js';
import { ok, type Result } from '../../../shared/domain/result.js';

export type DepositInput = {
  readonly accountId: string;
  /** Decimal da API, ex.: `"100.00"`. */
  readonly amount: string;
  readonly requestId: string;
};

export type DepositOutput = {
  readonly entryId: string;
  readonly amount: Money;
  readonly balance: Money;
  readonly occurredAt: Date;
};

export class Deposit {
  constructor(
    private readonly unitOfWork: FinancialUnitOfWork,
    private readonly notificationQueue: NotificationQueue,
    private readonly clock: Clock,
    private readonly idGenerator: IdGenerator,
    private readonly logger: Logger,
  ) {}

  async execute(
    input: DepositInput,
  ): Promise<Result<DepositOutput, InvalidAmount | Unauthenticated | PersistenceFailure>> {
    const amount = Money.fromDecimalString(input.amount);
    if (!amount.isOk) return amount;

    const entryId = this.idGenerator.next();
    const operationId = this.idGenerator.next();
    const occurredAt = this.clock.now();

    const committed = await this.unitOfWork.runForAccount(input.accountId, async (tx) => {
      const entry = LedgerEntry.deposit({
        id: entryId,
        accountId: input.accountId,
        operationId,
        amount: amount.value,
        occurredAt,
      });
      if (!entry.isOk) return entry;

      const balance = tx.account.balance.add(amount.value);
      await tx.setBalance(balance);
      await tx.appendLedgerEntry(entry.value);
      return ok({ balance, account: tx.account });
    });
    if (!committed.isOk) return committed;

    const { balance, account } = committed.value;
    const enqueued = await this.notificationQueue.enqueue({
      name: 'deposit-confirmation',
      data: {
        operationId,
        accountId: account.id,
        email: account.email,
        name: account.name,
        amount: amount.value.toDecimalString(),
        occurredAt: occurredAt.toISOString(),
        requestId: input.requestId,
      },
    });
    if (!enqueued.isOk) {
      this.logger.error(
        { err: enqueued.error.cause, operationId, requestId: input.requestId },
        'Falha ao enfileirar o e-mail de depósito',
      );
    }

    return ok({ entryId, amount: amount.value, balance, occurredAt });
  }
}
