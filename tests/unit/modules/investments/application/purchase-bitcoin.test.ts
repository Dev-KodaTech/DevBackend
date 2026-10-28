import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PurchaseBitcoin } from '../../../../../src/modules/investments/application/purchase-bitcoin.js';
import type {
  NotificationJob,
  NotificationQueue,
} from '../../../../../src/modules/notifications/application/notification-queue.js';
import { GetCurrentQuote } from '../../../../../src/modules/quotes/application/get-current-quote.js';
import { persistenceFailure } from '../../../../../src/shared/application/app-error.js';
import type { FinancialUnitOfWork } from '../../../../../src/shared/application/financial-unit-of-work.js';
import type { Logger } from '../../../../../src/shared/application/logger.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { err, type Result } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';
import { FakeQuoteProvider } from '../../../../support/fakes/fake-quote-provider.js';
import { InMemoryFinancialUnitOfWork } from '../../../../support/fakes/in-memory-financial-unit-of-work.js';
import { InMemoryQuoteCache } from '../../../../support/fakes/in-memory-quote-cache.js';
import { SequentialIdGenerator } from '../../../../support/fakes/sequential-id-generator.js';
import { SpyNotificationQueue } from '../../../../support/fakes/spy-notification-queue.js';

const ACCOUNT_ID = '0192f0c4-0000-7000-8000-000000000001';
const NOW = '2026-10-27T13:10:00.000Z';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};
const money = (cents: bigint) => unwrap(Money.fromCents(cents));

describe('PurchaseBitcoin', () => {
  let unitOfWork: InMemoryFinancialUnitOfWork;
  let notifications: SpyNotificationQueue;
  let quotes: FakeQuoteProvider;
  let logError: ReturnType<typeof vi.fn<Logger['error']>>;
  let purchase: PurchaseBitcoin;
  const clock = new FakeClock(NOW);

  const build = (queue: NotificationQueue = notifications, uow: FinancialUnitOfWork = unitOfWork) =>
    new PurchaseBitcoin(
      new GetCurrentQuote(quotes, new InMemoryQuoteCache(), clock, () => Promise.resolve()),
      uow,
      queue,
      clock,
      new SequentialIdGenerator(),
      { error: logError },
    );

  beforeEach(() => {
    unitOfWork = new InMemoryFinancialUnitOfWork();
    unitOfWork.addAccount({
      id: ACCOUNT_ID,
      name: 'Ana Souza',
      email: 'ana@example.com',
      balance: money(100000n),
    });
    notifications = new SpyNotificationQueue();
    quotes = new FakeQuoteProvider(clock);
    quotes.quote = { buyPriceCents: 49900000n, sellPriceCents: 50000000n };
    logError = vi.fn<Logger['error']>();
    purchase = build();
  });

  const execute = (amount: string, useCase = purchase) =>
    useCase.execute({ accountId: ACCOUNT_ID, amount, requestId: 'req-1' });

  it('compra pela cotação de venda e debita o saldo: R$ 1.000,00 − "500.00" → R$ 500,00', async () => {
    const result = unwrap(await execute('500.00'));

    expect(result.amountInvested.cents).toBe(50000n);
    expect(result.btcAmount.sats).toBe(100000n);
    expect(result.price.centsPerBtc).toBe(50000000n);
    expect(result.purchasedAt).toEqual(new Date(NOW));
    expect(result.balance.cents).toBe(50000n);
    expect(unitOfWork.balanceOf(ACCOUNT_ID)?.cents).toBe(50000n);
  });

  it('cria o Investment ACTIVE/PURCHASE com a sequência FIFO seguinte', async () => {
    const first = unwrap(await execute('500.00'));
    const second = unwrap(await execute('100.00'));

    const [investment, next, ...others] = unitOfWork.investmentsOf(ACCOUNT_ID);
    expect(others).toHaveLength(0);
    expect(investment).toMatchObject({
      id: first.investmentId,
      accountId: ACCOUNT_ID,
      status: 'ACTIVE',
      origin: 'PURCHASE',
      sourceInvestmentId: null,
      closedAt: null,
      purchasedAt: new Date(NOW),
    });
    expect(investment?.invested.cents).toBe(50000n);
    expect(investment?.purchasePrice.centsPerBtc).toBe(50000000n);
    expect(investment?.sats.sats).toBe(100000n);
    expect(next?.id).toBe(second.investmentId);
    expect(next?.fifoSequence).toBe((investment?.fifoSequence ?? 0n) + 1n);
  });

  it('grava a linha PURCHASE no ledger ligada ao investimento', async () => {
    const result = unwrap(await execute('500.00'));

    const [entry, ...others] = unitOfWork.ledgerOf(ACCOUNT_ID);
    expect(others).toHaveLength(0);
    expect(entry).toMatchObject({
      accountId: ACCOUNT_ID,
      type: 'PURCHASE',
      investmentId: result.investmentId,
      occurredAt: new Date(NOW),
    });
    expect(entry?.amount.cents).toBe(50000n);
    expect(entry?.sats?.sats).toBe(100000n);
    expect(entry?.price?.centsPerBtc).toBe(50000000n);
  });

  it('enfileira purchase-confirmation depois do commit', async () => {
    let balanceSeenByQueue: bigint | undefined;
    const queue: NotificationQueue = {
      enqueue: (job) => {
        balanceSeenByQueue = unitOfWork.balanceOf(ACCOUNT_ID)?.cents;
        return notifications.enqueue(job);
      },
    };

    unwrap(await execute('500.00', build(queue)));

    expect(balanceSeenByQueue).toBe(50000n);
    const [entry] = unitOfWork.ledgerOf(ACCOUNT_ID);
    expect(notifications.jobs).toEqual<NotificationJob[]>([
      {
        name: 'purchase-confirmation',
        data: {
          operationId: entry?.operationId ?? '',
          accountId: ACCOUNT_ID,
          email: 'ana@example.com',
          name: 'Ana Souza',
          amountInvested: '500.00',
          btcAmount: '0.00100000',
          price: '500000.00',
          occurredAt: NOW,
          requestId: 'req-1',
        },
      },
    ]);
  });

  it('QuoteUnavailable → nenhuma chamada à unit of work nem à fila', async () => {
    quotes.shouldFail = true;
    const runForAccount = vi.spyOn(unitOfWork, 'runForAccount');

    const result = await execute('500.00');

    expect(result).toEqual({ isOk: false, error: { kind: 'QuoteUnavailable' } });
    expect(runForAccount).not.toHaveBeenCalled();
    expect(notifications.jobs).toHaveLength(0);
  });

  it('InsufficientBalance → nenhum ledger, nenhum investimento, nenhum job', async () => {
    const result = await execute('1000.01');

    expect(result).toEqual({ isOk: false, error: { kind: 'InsufficientBalance' } });
    expect(unitOfWork.balanceOf(ACCOUNT_ID)?.cents).toBe(100000n);
    expect(unitOfWork.ledgerOf(ACCOUNT_ID)).toHaveLength(0);
    expect(unitOfWork.investmentsOf(ACCOUNT_ID)).toHaveLength(0);
    expect(notifications.jobs).toHaveLength(0);
  });

  it('menos de 1 satoshi → InvalidAmount sem ledger, investimento nem job', async () => {
    quotes.quote = { buyPriceCents: 199900000n, sellPriceCents: 200000000n };

    const result = await execute('0.01');

    expect(result).toEqual({ isOk: false, error: { kind: 'InvalidAmount' } });
    expect(unitOfWork.balanceOf(ACCOUNT_ID)?.cents).toBe(100000n);
    expect(unitOfWork.ledgerOf(ACCOUNT_ID)).toHaveLength(0);
    expect(unitOfWork.investmentsOf(ACCOUNT_ID)).toHaveLength(0);
    expect(notifications.jobs).toHaveLength(0);
  });

  it.each(['0', '-5', 'abc', '10.005', ''])(
    'amount inválido %j → InvalidAmount sem buscar cotação nem chamar a unit of work',
    async (amount) => {
      const runForAccount = vi.spyOn(unitOfWork, 'runForAccount');

      const result = await execute(amount);

      expect(result).toEqual({ isOk: false, error: { kind: 'InvalidAmount' } });
      expect(quotes.calls).toBe(0);
      expect(runForAccount).not.toHaveBeenCalled();
      expect(notifications.jobs).toHaveLength(0);
    },
  );

  it('falha da unit of work → devolve o erro e não enfileira nenhum job', async () => {
    const failing: FinancialUnitOfWork = {
      runForAccount: () => Promise.resolve(err(persistenceFailure())),
    };

    const result = await execute('500.00', build(notifications, failing));

    expect(result).toEqual({ isOk: false, error: { kind: 'PersistenceFailure' } });
    expect(notifications.jobs).toHaveLength(0);
  });

  it('falha ao enfileirar é logada e o resultado continua ok', async () => {
    notifications.shouldFail = true;

    const result = await execute('500.00');

    expect(result.isOk).toBe(true);
    expect(unitOfWork.balanceOf(ACCOUNT_ID)?.cents).toBe(50000n);
    expect(logError).toHaveBeenCalledOnce();
  });
});
