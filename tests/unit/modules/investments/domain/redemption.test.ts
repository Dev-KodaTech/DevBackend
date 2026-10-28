import { describe, expect, it } from 'vitest';

import type { Investment } from '../../../../../src/modules/investments/domain/investment.js';
import { planRedemption } from '../../../../../src/modules/investments/domain/redemption.js';
import { BitcoinAmount } from '../../../../../src/shared/domain/bitcoin-amount.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { BtcPrice } from '../../../../../src/shared/domain/quote.js';
import type { Result } from '../../../../../src/shared/domain/result.js';

const ACCOUNT_ID = '0192f0c4-0000-7000-8000-000000000001';
const REINVESTMENT_ID = '0192f0c6-0000-7000-8000-000000000001';
const NOW = new Date('2026-10-27T13:15:00.000Z');

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};
const money = (cents: bigint) => unwrap(Money.fromCents(cents));
const price = (centsPerBtc: bigint) => unwrap(BtcPrice.fromCentsPerBtc(centsPerBtc));

const investment = (
  id: string,
  fifoSequence: bigint,
  sats: bigint,
  purchasePriceCents: bigint,
  purchasedAt = new Date('2026-10-20T10:00:00.000Z'),
): Investment => ({
  id,
  accountId: ACCOUNT_ID,
  fifoSequence,
  purchasedAt,
  invested: money((sats * purchasePriceCents) / 100_000_000n),
  purchasePrice: price(purchasePriceCents),
  sats: unwrap(BitcoinAmount.fromSats(sats)),
  status: 'ACTIVE',
  origin: 'PURCHASE',
  sourceInvestmentId: null,
  closedAt: null,
});

const plan = (amountCents: bigint, buyPriceCents: bigint, investments: Investment[]) =>
  planRedemption(money(amountCents), price(buyPriceCents), investments, NOW, REINVESTMENT_ID);

describe('planRedemption', () => {
  // Compra atual a R$ 500.000,00: A (60000 sats) vale R$ 300,00 e B (80000 sats) vale R$ 400,00.
  const BUY_PRICE = 50000000n;
  const a = investment('A', 1n, 60000n, 40000000n, new Date('2026-10-01T10:00:00.000Z'));
  const b = investment('B', 2n, 80000n, 45000000n, new Date('2026-10-10T10:00:00.000Z'));

  it('cenário 1: resgate de R$ 300,00 → A fechado inteiro, B intacto, sem reinvestimento', () => {
    const result = unwrap(plan(30000n, BUY_PRICE, [a, b]));

    expect(result.toSell.sats).toBe(60000n);
    expect(result.credit.cents).toBe(30000n);
    expect(result.closedInvestments.map((closed) => closed.id)).toEqual(['A']);
    expect(result.closedInvestments[0]).toMatchObject({ status: 'CLOSED', closedAt: NOW });
    expect(result.reinvestment).toBeNull();
  });

  it('cenário 2: resgate de R$ 500,00 → A e B fechados, residual de B reinvestido com a cotação original', () => {
    const result = unwrap(plan(50000n, BUY_PRICE, [a, b]));

    expect(result.toSell.sats).toBe(100000n);
    expect(result.closedInvestments.map((closed) => closed.id)).toEqual(['A', 'B']);
    expect(result.reinvestment).toMatchObject({
      id: REINVESTMENT_ID,
      accountId: ACCOUNT_ID,
      status: 'ACTIVE',
      origin: 'REINVESTMENT',
      sourceInvestmentId: 'B',
      fifoSequence: 2n,
      purchasedAt: b.purchasedAt,
      closedAt: null,
    });
    expect(result.reinvestment?.sats.sats).toBe(40000n);
    expect(result.reinvestment?.purchasePrice.centsPerBtc).toBe(45000000n);
    expect(result.reinvestment?.invested.cents).toBe(18000n);
  });

  it('percorre por fifoSequence ascendente, independentemente da ordem recebida', () => {
    const result = unwrap(plan(30000n, BUY_PRICE, [b, a]));

    expect(result.closedInvestments.map((closed) => closed.id)).toEqual(['A']);
  });

  it('cenário 3: B 100000 sats a R$ 400.000,00, compra atual R$ 500.000,00, resgate R$ 200,00', () => {
    const onlyB = investment('B', 7n, 100000n, 40000000n);

    const result = unwrap(plan(20000n, BUY_PRICE, [onlyB]));

    expect(result.toSell.sats).toBe(40000n);
    expect(result.closedInvestments.map((closed) => closed.id)).toEqual(['B']);
    expect(result.reinvestment?.sats.sats).toBe(60000n);
    expect(result.reinvestment?.invested.cents).toBe(24000n);
    expect(result.reinvestment?.purchasePrice.centsPerBtc).toBe(40000000n);
    expect(result.reinvestment?.purchasedAt).toEqual(onlyB.purchasedAt);
    expect(result.reinvestment?.fifoSequence).toBe(7n);
    expect(result.reinvestment?.sourceInvestmentId).toBe('B');
  });

  it('edge case: R$ 100,00 a R$ 350.000,00 → toSell = 28572 (arredondado para cima)', () => {
    const result = unwrap(plan(10000n, 35000000n, [investment('A', 1n, 100000n, 30000000n)]));

    expect(result.toSell.sats).toBe(28572n);
    expect(result.reinvestment?.sats.sats).toBe(71428n);
  });

  it('available é calculado sobre o total de sats, e não a soma dos pisos', () => {
    // Cada lote de 3 sats vale 0,99999999 centavo (piso 0); juntos valem 1,99999998 (piso 1).
    const tiny = [investment('A', 1n, 3n, 33333333n), investment('B', 2n, 3n, 33333333n)];

    const result = unwrap(plan(1n, 33333333n, tiny));

    expect(result.toSell.sats).toBe(6n);
    expect(result.reinvestment).toBeNull();
  });

  it('amount > available → RedemptionExceedsAvailable', () => {
    expect(plan(70001n, BUY_PRICE, [a, b])).toEqual({
      isOk: false,
      error: { kind: 'RedemptionExceedsAvailable' },
    });
  });

  it('sem investimentos → RedemptionExceedsAvailable', () => {
    expect(plan(1n, BUY_PRICE, [])).toEqual({
      isOk: false,
      error: { kind: 'RedemptionExceedsAvailable' },
    });
  });

  it('amount = available → vende Σ sats, fecha tudo e não reinveste', () => {
    const result = unwrap(plan(70000n, BUY_PRICE, [a, b]));

    expect(result.toSell.sats).toBe(140000n);
    expect(result.closedInvestments.map((closed) => closed.id)).toEqual(['A', 'B']);
    expect(result.reinvestment).toBeNull();
  });

  it('amount = available vende tudo mesmo quando o teto daria menos (100001 sats → 100001, não 100000)', () => {
    const result = unwrap(plan(50000n, BUY_PRICE, [investment('A', 1n, 100001n, 40000000n)]));

    expect(result.toSell.sats).toBe(100001n);
    expect(result.reinvestment).toBeNull();
  });
});
