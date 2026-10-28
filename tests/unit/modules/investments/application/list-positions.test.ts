import { beforeEach, describe, expect, it } from 'vitest';

import type { InvestmentReader } from '../../../../../src/modules/investments/application/investment-reader.js';
import { ListPositions } from '../../../../../src/modules/investments/application/list-positions.js';
import type { Investment } from '../../../../../src/modules/investments/domain/investment.js';
import { GetCurrentQuote } from '../../../../../src/modules/quotes/application/get-current-quote.js';
import { persistenceFailure } from '../../../../../src/shared/application/app-error.js';
import { BitcoinAmount } from '../../../../../src/shared/domain/bitcoin-amount.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { BtcPrice } from '../../../../../src/shared/domain/quote.js';
import { err, ok, type Result } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';
import { FakeQuoteProvider } from '../../../../support/fakes/fake-quote-provider.js';
import { InMemoryQuoteCache } from '../../../../support/fakes/in-memory-quote-cache.js';

const ACCOUNT_ID = '0192f0c4-0000-7000-8000-000000000001';
const NOW = '2026-10-27T13:15:00.000Z';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};

const investment = (
  id: string,
  fifoSequence: bigint,
  investedCents: bigint,
  purchasePriceCents: bigint,
  sats: bigint,
): Investment => ({
  id,
  accountId: ACCOUNT_ID,
  fifoSequence,
  purchasedAt: new Date(
    `2026-10-${String(10 + Number(fifoSequence)).padStart(2, '0')}T10:00:00.000Z`,
  ),
  invested: unwrap(Money.fromCents(investedCents)),
  purchasePrice: unwrap(BtcPrice.fromCentsPerBtc(purchasePriceCents)),
  sats: unwrap(BitcoinAmount.fromSats(sats)),
  status: 'ACTIVE',
  origin: 'PURCHASE',
  sourceInvestmentId: null,
  closedAt: null,
});

describe('ListPositions', () => {
  let quotes: FakeQuoteProvider;
  let stored: Result<Investment[], ReturnType<typeof persistenceFailure>>;
  let readerCalls: string[];
  const clock = new FakeClock(NOW);

  const reader: InvestmentReader = {
    listActive: (accountId) => {
      readerCalls.push(accountId);
      return Promise.resolve(stored);
    },
  };

  const listPositions = () =>
    new ListPositions(
      new GetCurrentQuote(quotes, new InMemoryQuoteCache(), clock, () => Promise.resolve()),
      reader,
    ).execute({ accountId: ACCOUNT_ID });

  beforeEach(() => {
    quotes = new FakeQuoteProvider(clock);
    quotes.quote = { buyPriceCents: 55000000n, sellPriceCents: 55100000n };
    stored = ok([]);
    readerCalls = [];
  });

  it('QuoteUnavailable é propagado', async () => {
    quotes.shouldFail = true;
    stored = ok([investment('inv-1', 1n, 50000n, 50000000n, 100000n)]);

    const result = await listPositions();

    expect(result).toEqual({ isOk: false, error: { kind: 'QuoteUnavailable' } });
  });

  it('sem investimentos e cotação ok → investments: [] com a cotação de compra', async () => {
    const result = unwrap(await listPositions());

    expect(result.investments).toEqual([]);
    expect(result.quote.buyPrice.centsPerBtc).toBe(55000000n);
    expect(result.quote.quotedAt).toEqual(new Date(NOW));
    expect(readerCalls).toEqual([ACCOUNT_ID]);
  });

  it('usa o buyPrice (não o sellPrice) da cotação atual: +10,00% e R$ 550,00', async () => {
    stored = ok([investment('inv-1', 1n, 50000n, 50000000n, 100000n)]);

    const [position, ...others] = unwrap(await listPositions()).investments;

    expect(others).toHaveLength(0);
    expect(position?.id).toBe('inv-1');
    expect(position?.purchasedAt).toEqual(new Date('2026-10-11T10:00:00.000Z'));
    expect(position?.amountInvested.cents).toBe(50000n);
    expect(position?.btcAmount.sats).toBe(100000n);
    expect(position?.purchasePrice.centsPerBtc).toBe(50000000n);
    expect(position?.priceVariationPercent).toBe('10.00');
    expect(position?.currentGrossValue.cents).toBe(55000n);
  });

  it('variação negativa: compra a R$ 500.000, cotação atual R$ 495.000 → "-1.00" e R$ 495,00', async () => {
    quotes.quote = { buyPriceCents: 49500000n, sellPriceCents: 49600000n };
    stored = ok([investment('inv-1', 1n, 50000n, 50000000n, 100000n)]);

    const [position] = unwrap(await listPositions()).investments;

    expect(position?.priceVariationPercent).toBe('-1.00');
    expect(position?.currentGrossValue.cents).toBe(49500n);
  });

  it('ordena por fifoSequence ascendente', async () => {
    stored = ok([
      investment('inv-3', 3n, 10000n, 40000000n, 25000n),
      investment('inv-1', 1n, 50000n, 50000000n, 100000n),
      investment('inv-2', 2n, 20000n, 45000000n, 44444n),
    ]);

    const result = unwrap(await listPositions());

    expect(result.investments.map((position) => position.id)).toEqual(['inv-1', 'inv-2', 'inv-3']);
  });

  it('propaga PersistenceFailure do reader', async () => {
    stored = err(persistenceFailure());

    const result = await listPositions();

    expect(result).toEqual(err(persistenceFailure()));
  });
});
