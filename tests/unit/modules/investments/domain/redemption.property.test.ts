import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { Investment } from '../../../../../src/modules/investments/domain/investment.js';
import { planRedemption } from '../../../../../src/modules/investments/domain/redemption.js';
import { BitcoinAmount, SATS_PER_BTC } from '../../../../../src/shared/domain/bitcoin-amount.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { BtcPrice } from '../../../../../src/shared/domain/quote.js';
import type { Result } from '../../../../../src/shared/domain/result.js';

const NOW = new Date('2026-10-27T13:15:00.000Z');
const REINVESTMENT_ID = 'reinvestment';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};

const lotArbitrary = fc.record({
  sats: fc.bigInt({ min: 1n, max: 2_100_000_000_000_000n }),
  purchasePriceCents: fc.bigInt({ min: 1n, max: 10_000_000_000n }),
});

/** Carteira com posições FIFO distintas, entregue embaralhada. */
const portfolioArbitrary = fc.array(lotArbitrary, { minLength: 1, maxLength: 8 }).chain((lots) =>
  fc.shuffledSubarray(
    lots.map((lot, index): Investment => ({
      id: `inv-${index}`,
      accountId: 'account',
      fifoSequence: BigInt(index + 1),
      purchasedAt: new Date(Date.UTC(2026, 9, 1 + index)),
      invested: unwrap(Money.fromCents((lot.sats * lot.purchasePriceCents) / SATS_PER_BTC)),
      purchasePrice: unwrap(BtcPrice.fromCentsPerBtc(lot.purchasePriceCents)),
      sats: unwrap(BitcoinAmount.fromSats(lot.sats)),
      status: 'ACTIVE',
      origin: 'PURCHASE',
      sourceInvestmentId: null,
      closedAt: null,
    })),
    { minLength: lots.length, maxLength: lots.length },
  ),
);

const buyPriceArbitrary = fc.bigInt({ min: 1n, max: 100_000_000_000n });
/** Fração do disponível, em partes por milhão. */
const fractionArbitrary = fc.bigInt({ min: 1n, max: 1_000_000n });

const totalSats = (investments: readonly Investment[]) =>
  investments.reduce((sum, investment) => sum + investment.sats.sats, 0n);
const availableCents = (investments: readonly Investment[], buyPriceCents: bigint) =>
  (totalSats(investments) * buyPriceCents) / SATS_PER_BTC;

describe('planRedemption (propriedades)', () => {
  it('conserva os satoshis, liquida no máximo um lote parcialmente e credita exatamente o valor', () => {
    fc.assert(
      fc.property(
        portfolioArbitrary,
        buyPriceArbitrary,
        fractionArbitrary,
        (investments, buyPriceCents, fraction) => {
          const available = availableCents(investments, buyPriceCents);
          fc.pre(available >= 1n);
          const amountCents = (available * fraction) / 1_000_000n || 1n;

          const plan = unwrap(
            planRedemption(
              unwrap(Money.fromCents(amountCents)),
              unwrap(BtcPrice.fromCentsPerBtc(buyPriceCents)),
              investments,
              NOW,
              REINVESTMENT_ID,
            ),
          );

          const before = totalSats(investments);
          const closedIds = new Set(plan.closedInvestments.map((closed) => closed.id));
          const residual = plan.reinvestment?.sats.sats ?? 0n;
          const sold = totalSats(plan.closedInvestments) - residual;
          const after =
            totalSats(investments.filter((investment) => !closedIds.has(investment.id))) + residual;

          // (1) Σ sats vendidos = toSell ≤ Σ sats ativos antes
          expect(sold).toBe(plan.toSell.sats);
          expect(plan.toSell.sats <= before).toBe(true);
          // (2) Σ sats ativos depois = Σ sats ativos antes − toSell
          expect(after).toBe(before - plan.toSell.sats);
          // (3) no máximo um investimento é parcialmente liquidado: o último fechado
          if (plan.reinvestment !== null) {
            expect(plan.reinvestment.sourceInvestmentId).toBe(plan.closedInvestments.at(-1)?.id);
            expect(residual > 0n).toBe(true);
          }
          // (4) o crédito é exatamente amountCents
          expect(plan.credit.cents).toBe(amountCents);
        },
      ),
    );
  });

  it('amountCents = available sempre vende Σ sats e não gera reinvestimento', () => {
    fc.assert(
      fc.property(portfolioArbitrary, buyPriceArbitrary, (investments, buyPriceCents) => {
        const available = availableCents(investments, buyPriceCents);
        fc.pre(available >= 1n);

        const plan = unwrap(
          planRedemption(
            unwrap(Money.fromCents(available)),
            unwrap(BtcPrice.fromCentsPerBtc(buyPriceCents)),
            investments,
            NOW,
            REINVESTMENT_ID,
          ),
        );

        // (5)
        expect(plan.toSell.sats).toBe(totalSats(investments));
        expect(plan.closedInvestments).toHaveLength(investments.length);
        expect(plan.reinvestment).toBeNull();
      }),
    );
  });
});
