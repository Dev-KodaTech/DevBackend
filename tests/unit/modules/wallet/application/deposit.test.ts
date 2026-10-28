import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  NotificationJob,
  NotificationQueue,
} from '../../../../../src/modules/notifications/application/notification-queue.js';
import { Deposit } from '../../../../../src/modules/wallet/application/deposit.js';
import { persistenceFailure } from '../../../../../src/shared/application/app-error.js';
import type { FinancialUnitOfWork } from '../../../../../src/shared/application/financial-unit-of-work.js';
import type { Logger } from '../../../../../src/shared/application/logger.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { err, type Result } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';
import { InMemoryFinancialUnitOfWork } from '../../../../support/fakes/in-memory-financial-unit-of-work.js';
import { SequentialIdGenerator } from '../../../../support/fakes/sequential-id-generator.js';
import { SpyNotificationQueue } from '../../../../support/fakes/spy-notification-queue.js';

const ACCOUNT_ID = '0192f0c4-0000-7000-8000-000000000001';
const NOW = '2026-10-27T13:05:00.000Z';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};
const money = (cents: bigint) => unwrap(Money.fromCents(cents));

describe('Deposit', () => {
  let unitOfWork: InMemoryFinancialUnitOfWork;
  let notifications: SpyNotificationQueue;
  let logError: ReturnType<typeof vi.fn<Logger['error']>>;
  let deposit: Deposit;
  const clock = new FakeClock(NOW);

  const build = (queue: NotificationQueue = notifications, uow: FinancialUnitOfWork = unitOfWork) =>
    new Deposit(uow, queue, clock, new SequentialIdGenerator(), { error: logError });

  beforeEach(() => {
    unitOfWork = new InMemoryFinancialUnitOfWork();
    unitOfWork.addAccount({
      id: ACCOUNT_ID,
      name: 'Ana Souza',
      email: 'ana@example.com',
      balance: money(5000n),
    });
    notifications = new SpyNotificationQueue();
    logError = vi.fn<Logger['error']>();
    deposit = build();
  });

  const execute = (amount: string, useCase = deposit) =>
    useCase.execute({ accountId: ACCOUNT_ID, amount, requestId: 'req-1' });

  it('credita o valor no saldo: 5000n + "100.00" → 15000n', async () => {
    const result = unwrap(await execute('100.00'));

    expect(result.amount.cents).toBe(10000n);
    expect(result.balance.cents).toBe(15000n);
    expect(result.occurredAt).toEqual(new Date(NOW));
    expect(unitOfWork.balanceOf(ACCOUNT_ID)?.cents).toBe(15000n);
  });

  it('grava a linha DEPOSIT no ledger com operationId novo', async () => {
    const result = unwrap(await execute('100.00'));

    const [entry, ...others] = unitOfWork.ledgerOf(ACCOUNT_ID);
    expect(others).toHaveLength(0);
    expect(entry).toMatchObject({
      id: result.entryId,
      accountId: ACCOUNT_ID,
      type: 'DEPOSIT',
      sats: null,
      price: null,
      investmentId: null,
      occurredAt: new Date(NOW),
    });
    expect(entry?.amount.cents).toBe(10000n);
    expect(entry?.operationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(entry?.operationId).not.toBe(entry?.id);
  });

  it('enfileira deposit-confirmation depois do commit', async () => {
    let balanceSeenByQueue: bigint | undefined;
    const queue: NotificationQueue = {
      enqueue: (job) => {
        balanceSeenByQueue = unitOfWork.balanceOf(ACCOUNT_ID)?.cents;
        return notifications.enqueue(job);
      },
    };

    unwrap(await execute('100.00', build(queue)));

    expect(balanceSeenByQueue).toBe(15000n);
    const [entry] = unitOfWork.ledgerOf(ACCOUNT_ID);
    expect(notifications.jobs).toEqual<NotificationJob[]>([
      {
        name: 'deposit-confirmation',
        data: {
          operationId: entry?.operationId ?? '',
          accountId: ACCOUNT_ID,
          email: 'ana@example.com',
          name: 'Ana Souza',
          amount: '100.00',
          occurredAt: NOW,
          requestId: 'req-1',
        },
      },
    ]);
  });

  it.each(['0', '-5', 'abc', '10.005', '1e3', '01.00', ''])(
    'amount inválido %j → InvalidAmount sem chamar a unit of work nem a fila',
    async (amount) => {
      const runForAccount = vi.spyOn(unitOfWork, 'runForAccount');

      const result = await execute(amount);

      expect(result).toEqual({ isOk: false, error: { kind: 'InvalidAmount' } });
      expect(runForAccount).not.toHaveBeenCalled();
      expect(notifications.jobs).toHaveLength(0);
    },
  );

  it('falha da unit of work → devolve o erro e não enfileira nenhum job', async () => {
    const failing: FinancialUnitOfWork = {
      runForAccount: () => Promise.resolve(err(persistenceFailure())),
    };

    const result = await execute('100.00', build(notifications, failing));

    expect(result).toEqual({ isOk: false, error: { kind: 'PersistenceFailure' } });
    expect(notifications.jobs).toHaveLength(0);
  });

  it('conta inexistente → Unauthenticated e nenhum job', async () => {
    const result = await deposit.execute({
      accountId: '0192f0c4-0000-7000-8000-00000000ffff',
      amount: '100.00',
      requestId: 'req-1',
    });

    expect(result).toEqual({ isOk: false, error: { kind: 'Unauthenticated' } });
    expect(notifications.jobs).toHaveLength(0);
  });

  it('falha ao enfileirar é logada e o resultado continua ok', async () => {
    notifications.shouldFail = true;

    const result = await execute('100.00');

    expect(result.isOk).toBe(true);
    expect(unitOfWork.balanceOf(ACCOUNT_ID)?.cents).toBe(15000n);
    expect(logError).toHaveBeenCalledOnce();
  });
});
