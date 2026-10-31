import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { money } from '../../../src/domain/money';
import {
  buildBuyPreview,
  buildSellPreview,
  estimateBuy,
  estimateSell,
} from '../../../src/domain/preview';

// SC-011: compra truncada e venda arredondada para cima, em 8 casas.

const QUOTE = {
  buyPrice: money(35_000_000n),
  sellPrice: money(50_000_000n),
  quotedAt: new Date('2026-10-30T16:10:00.000Z'),
};

describe('estimateBuy', () => {
  it('R$ 100,00 a R$ 350.000,00 → 0,00028571 BTC (truncado)', () => {
    expect(estimateBuy(money(10_000n), money(35_000_000n)).satoshis).toBe(28571n);
  });

  it('R$ 500,00 a R$ 500.000,00 → 0,00100000 BTC', () => {
    expect(estimateBuy(money(50_000n), money(50_000_000n)).satoshis).toBe(100000n);
  });

  it('R$ 500,00 a R$ 520.000,00 → 0,00096153 BTC', () => {
    expect(estimateBuy(money(50_000n), money(52_000_000n)).satoshis).toBe(96153n);
  });

  it('R$ 0,01 a R$ 2.000.000,00: abaixo de 1 satoshi → 0 (a recusa é da API)', () => {
    expect(estimateBuy(money(1n), money(200_000_000n)).satoshis).toBe(0n);
  });
});

describe('estimateSell', () => {
  it('R$ 100,00 a R$ 350.000,00 → 0,00028572 BTC (para cima)', () => {
    expect(estimateSell(money(10_000n), money(35_000_000n)).satoshis).toBe(28572n);
  });

  it('R$ 700,00 a R$ 350.000,00 → 0,00200000 BTC exato', () => {
    expect(estimateSell(money(70_000n), money(35_000_000n)).satoshis).toBe(200000n);
  });
});

describe('propriedades', () => {
  it('estimateSell ≥ estimateBuy para os mesmos operandos, com diferença de no máximo 1 satoshi', () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 1n, max: 10n ** 15n }),
        fc.bigInt({ min: 1n, max: 10n ** 12n }),
        (amountCents, priceCents) => {
          const buy = estimateBuy(money(amountCents), money(priceCents)).satoshis;
          const sell = estimateSell(money(amountCents), money(priceCents)).satoshis;
          expect(sell).toBeGreaterThanOrEqual(buy);
          expect(sell - buy).toBeLessThanOrEqual(1n);
        },
      ),
    );
  });
});

describe('prévias', () => {
  it('compra usa a cotação de venda e nunca é vinculante', () => {
    expect(buildBuyPreview(money(50_000n), QUOTE)).toEqual({
      amount: money(50_000n),
      quotePrice: QUOTE.sellPrice,
      quotedAt: QUOTE.quotedAt,
      estimatedBtc: { satoshis: 100000n },
      binding: false,
    });
  });

  it('venda usa a cotação de compra', () => {
    const preview = buildSellPreview(money(10_000n), QUOTE);
    expect(preview.quotePrice).toBe(QUOTE.buyPrice);
    expect(preview.estimatedBtc.satoshis).toBe(28572n);
  });
});
