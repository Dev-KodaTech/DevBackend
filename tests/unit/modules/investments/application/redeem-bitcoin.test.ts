import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RedeemBitcoin } from '../../../../../src/modules/investments/application/redeem-bitcoin.js';
import type { Investment } from '../../../../../src/modules/investments/domain/investment.js';
import type {
  NotificationJob,
  NotificationQueue,
} from '../../../../../src/modules/notifications/application/notification-queue.js';
import { GetCurrentQuote } from '../../../../../src/modules/quotes/application/get-current-quote.js';
import { persistenceFailure } from '../../../../../src/shared/application/app-error.js';
import type { FinancialUnitOfWork } from '../../../../../src/shared/application/financial-unit-of-work.js';
import type { Logger } from '../../../../../src/shared/application/logger.js';
import { BitcoinAmount } from '../../../../../src/shared/domain/bitcoin-amount.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { BtcPrice } from '../../../../../src/shared/domain/quote.js';
import { err, type Result } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';
import { FakeQuoteProvider } from '../../../../support/fakes/fake-quote-provider.js';
import { InMemoryFinancialUnitOfWork } from '../../../../support/fakes/in-memory-financial-unit-of-work.js';
import { InMemoryQuoteCache } from '../../../../support/fakes/in-memory-quote-cache.js';
import { SequentialIdGenerator } from '../../../../support/fakes/sequential-id-generator.js';
import { SpyNotificationQueue } from '../../../../support/fakes/spy-notification-queue.js';

const ACCOUNT_ID = '0192f0c4-0000-7000-8000-000000000001';
const B_ID = '0192f0c5-0000-7000-8000-00000000000b';
const NOW = '2026-10-27T13:15:00.000Z';
const B_PURCHASED_AT = new Date('2026-10-20T10:00:00.000Z');

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};
const money = (cents: bigint) => unwrap(Money.fromCents(cents));

/** Investimento B da US7 cenário 3: 0,001 BTC comprado a R$ 400.000,00 (R$ 400,00). */
const investmentB: Investment = {
  id: B_ID,
  accountId: ACCOUNT_ID,
  fifoSequence: 7n,
  purchasedAt: B_PURCHASED_AT,
  invested: money(40000n),
  purchasePrice: unwrap(BtcPrice.fromCentsPerBtc(40000000n)),
  sats: unwrap(BitcoinAmount.fromSats(100000n)),
  status: 'ACTIVE',
  origin: 'PURCHASE',
  sourceInvestmentId: null,
  closedAt: null,
};

describe('RedeemBitcoin', () => {
  let unitOfWork: InMemoryFinancialUnitOfWork;
  let notifications: SpyNotificationQueue;
  let quotes: FakeQuoteProvider;
  let logError: ReturnType<typeof vi.fn<Logger['error']>>;
  let redeem: RedeemBitcoin;
  const clock = new FakeClock(NOW);

  const build = (queue: NotificationQueue = notifications, uow: FinancialUnitOfWork = unitOfWork) =>
    new RedeemBitcoin(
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
    unitOfWork.addInvestment(investmentB);
    notifications = new SpyNotificationQueue();
    quotes = new FakeQuoteProvider(clock);
    // Compra R$ 500.000,00; venda diferente para provar que o resgate usa a cotação de compra.
    quotes.quote = { buyPriceCents: 50000000n, sellPriceCents: 50100000n };
    logError = vi.fn<Logger['error']>();
    redeem = build();
  });

  const execute = (amount: string, useCase = redeem) =>
    useCase.execute({ accountId: ACCOUNT_ID, amount, requestId: 'req-1' });

  const reinvestmentOf = () =>
    unitOfWork.investmentsOf(ACCOUNT_ID).find((investment) => investment.origin === 'REINVESTMENT');

  it('cenário 3: resgata R$ 200,00 pela cotação de compra e credita exatamente o valor', async () => {
    const result = unwrap(await execute('200.00'));

    expect(result.amountRedeemed.cents).toBe(20000n);
    expect(result.btcSold.sats).toBe(40000n);
    expect(result.price.centsPerBtc).toBe(50000000n);
    expect(result.occurredAt).toEqual(new Date(NOW));
    expect(result.balance.cents).toBe(120000n);
    expect(result.closedInvestmentIds).toEqual([B_ID]);
    expect(unitOfWork.balanceOf(ACCOUNT_ID)?.cents).toBe(120000n);
  });

  it('lê os investimentos ativos dentro da transação', async () => {
    const listActiveInvestments = vi.fn();
    const spying: FinancialUnitOfWork = {
      runForAccount: (accountId, work) =>
        unitOfWork.runForAccount(accountId, (tx) =>
          work({
            ...tx,
            listActiveInvestments: () => {
              listActiveInvestments();
              return tx.listActiveInvestments();
            },
          }),
        ),
    };

    unwrap(await execute('200.00', build(notifications, spying)));

    expect(listActiveInvestments).toHaveBeenCalledOnce();
  });

  it('fecha o investimento consumido com closedAt = now e cria o reinvestimento herdando data, cotação e posição FIFO', async () => {
    const result = unwrap(await execute('200.00'));

    const closed = unitOfWork
      .investmentsOf(ACCOUNT_ID)
      .find((investment) => investment.id === B_ID);
    expect(closed).toMatchObject({ status: 'CLOSED', closedAt: new Date(NOW) });

    const reinvestment = reinvestmentOf();
    expect(reinvestment).toMatchObject({
      id: result.reinvestment?.investmentId,
      accountId: ACCOUNT_ID,
      status: 'ACTIVE',
      origin: 'REINVESTMENT',
      sourceInvestmentId: B_ID,
      fifoSequence: 7n,
      purchasedAt: B_PURCHASED_AT,
      closedAt: null,
    });
    expect(reinvestment?.sats.sats).toBe(60000n);
    expect(reinvestment?.invested.cents).toBe(24000n);
    expect(reinvestment?.purchasePrice.centsPerBtc).toBe(40000000n);

    expect(result.reinvestment?.btcAmount.sats).toBe(60000n);
    expect(result.reinvestment?.amountInvested.cents).toBe(24000n);
    expect(result.reinvestment?.price.centsPerBtc).toBe(40000000n);
    expect(result.reinvestment?.purchasedAt).toEqual(B_PURCHASED_AT);
  });

  it('grava REDEMPTION e REINVESTMENT com o mesmo operationId (= redemptionId)', async () => {
    const result = unwrap(await execute('200.00'));

    const [redemption, reinvestment, ...others] = unitOfWork.ledgerOf(ACCOUNT_ID);
    expect(others).toHaveLength(0);
    expect(redemption).toMatchObject({
      type: 'REDEMPTION',
      operationId: result.redemptionId,
      investmentId: null,
      occurredAt: new Date(NOW),
    });
    expect(redemption?.amount.cents).toBe(20000n);
    expect(redemption?.sats?.sats).toBe(40000n);
    expect(redemption?.price?.centsPerBtc).toBe(50000000n);

    expect(reinvestment).toMatchObject({
      type: 'REINVESTMENT',
      operationId: result.redemptionId,
      investmentId: result.reinvestment?.investmentId,
      occurredAt: new Date(NOW),
    });
    expect(reinvestment?.amount.cents).toBe(24000n);
    expect(reinvestment?.sats?.sats).toBe(60000n);
    expect(reinvestment?.price?.centsPerBtc).toBe(40000000n);
  });

  it('liquidação total → reinvestment null e apenas a linha REDEMPTION', async () => {
    const result = unwrap(await execute('500.00'));

    expect(result.btcSold.sats).toBe(100000n);
    expect(result.reinvestment).toBeNull();
    expect(reinvestmentOf()).toBeUndefined();
    expect(unitOfWork.ledgerOf(ACCOUNT_ID).map((entry) => entry.type)).toEqual(['REDEMPTION']);
  });

  it('enfileira redemption-confirmation depois do commit', async () => {
    let balanceSeenByQueue: bigint | undefined;
    const queue: NotificationQueue = {
      enqueue: (job) => {
        balanceSeenByQueue = unitOfWork.balanceOf(ACCOUNT_ID)?.cents;
        return notifications.enqueue(job);
      },
    };

    const result = unwrap(await execute('200.00', build(queue)));

    expect(balanceSeenByQueue).toBe(120000n);
    expect(notifications.jobs).toEqual<NotificationJob[]>([
      {
        name: 'redemption-confirmation',
        data: {
          operationId: result.redemptionId,
          accountId: ACCOUNT_ID,
          email: 'ana@example.com',
          name: 'Ana Souza',
          amountRedeemed: '200.00',
          btcSold: '0.00040000',
          occurredAt: NOW,
          requestId: 'req-1',
        },
      },
    ]);
  });

  const expectNothingChanged = () => {
    expect(unitOfWork.balanceOf(ACCOUNT_ID)?.cents).toBe(100000n);
    expect(unitOfWork.ledgerOf(ACCOUNT_ID)).toHaveLength(0);
    expect(unitOfWork.investmentsOf(ACCOUNT_ID)).toEqual([investmentB]);
    expect(notifications.jobs).toHaveLength(0);
  };

  it('RedemptionExceedsAvailable → nada alterado, sem job', async () => {
    const result = await execute('500.01');

    expect(result).toEqual({ isOk: false, error: { kind: 'RedemptionExceedsAvailable' } });
    expectNothingChanged();
  });

  it('QuoteUnavailable → nenhuma chamada à unit of work nem à fila', async () => {
    quotes.shouldFail = true;
    const runForAccount = vi.spyOn(unitOfWork, 'runForAccount');

    const result = await execute('200.00');

    expect(result).toEqual({ isOk: false, error: { kind: 'QuoteUnavailable' } });
    expect(runForAccount).not.toHaveBeenCalled();
    expectNothingChanged();
  });

  it.each(['0', '-5', 'abc', '10.005', ''])(
    'amount inválido %j → InvalidAmount sem buscar cotação nem chamar a unit of work',
    async (amount) => {
      const runForAccount = vi.spyOn(unitOfWork, 'runForAccount');

      const result = await execute(amount);

      expect(result).toEqual({ isOk: false, error: { kind: 'InvalidAmount' } });
      expect(quotes.calls).toBe(0);
      expect(runForAccount).not.toHaveBeenCalled();
      expectNothingChanged();
    },
  );

  it('falha da unit of work → devolve o erro e não enfileira nenhum job', async () => {
    const failing: FinancialUnitOfWork = {
      runForAccount: () => Promise.resolve(err(persistenceFailure())),
    };

    const result = await execute('200.00', build(notifications, failing));

    expect(result).toEqual({ isOk: false, error: { kind: 'PersistenceFailure' } });
    expect(notifications.jobs).toHaveLength(0);
  });

  it('falha ao enfileirar é logada e o resultado continua ok', async () => {
    notifications.shouldFail = true;

    const result = await execute('200.00');

    expect(result.isOk).toBe(true);
    expect(unitOfWork.balanceOf(ACCOUNT_ID)?.cents).toBe(120000n);
    expect(logError).toHaveBeenCalledOnce();
  });
});
