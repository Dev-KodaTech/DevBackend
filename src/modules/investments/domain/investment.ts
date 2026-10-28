import { SATS_PER_BTC, type BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import { invalidAmount, type InvalidAmount } from '../../../shared/domain/domain-error.js';
import { divideFloor } from '../../../shared/domain/integer-math.js';
import { Money } from '../../../shared/domain/money.js';
import type { BtcPrice } from '../../../shared/domain/quote.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';

export type InvestmentStatus = 'ACTIVE' | 'CLOSED';
export type InvestmentOrigin = 'PURCHASE' | 'REINVESTMENT';

/** Lote de bitcoin do cliente; consumido em ordem FIFO no resgate. */
export type Investment = {
  readonly id: string;
  readonly accountId: string;
  /** Da sequence `investment_fifo_seq` na compra; **copiado** no reinvestimento (FR-029). */
  readonly fifoSequence: bigint;
  /** Instante da compra; **herdado** no reinvestimento (FR-029). */
  readonly purchasedAt: Date;
  /** `> 0` na compra; `≥ 0` no reinvestimento. */
  readonly invested: Money;
  /** Cotação de venda usada na compra; herdada no reinvestimento. */
  readonly purchasePrice: BtcPrice;
  /** `CHECK (sats > 0)`. */
  readonly sats: BitcoinAmount;
  readonly status: InvestmentStatus;
  readonly origin: InvestmentOrigin;
  /** Obrigatório se `origin = REINVESTMENT`. */
  readonly sourceInvestmentId: string | null;
  /** Preenchido ao encerrar. */
  readonly closedAt: Date | null;
};

type PurchaseInvestmentInput = Pick<
  Investment,
  'id' | 'accountId' | 'fifoSequence' | 'purchasedAt' | 'invested' | 'purchasePrice' | 'sats'
>;

export function createPurchaseInvestment(
  input: PurchaseInvestmentInput,
): Result<Investment, InvalidAmount> {
  if (input.invested.isZero() || input.sats.isZero()) return err(invalidAmount());
  return ok({
    ...input,
    status: 'ACTIVE',
    origin: 'PURCHASE',
    sourceInvestmentId: null,
    closedAt: null,
  });
}

/**
 * Residual de uma liquidação parcial (FR-029): herda cotação, data de compra e posição FIFO do
 * investimento de origem; `invested = (residual × purchasePrice) ÷↓ SATS`, podendo ser zero.
 */
export function createReinvestment(
  id: string,
  source: Investment,
  residual: BitcoinAmount,
): Result<Investment, InvalidAmount> {
  if (residual.isZero()) return err(invalidAmount());
  const invested = Money.fromCents(
    divideFloor(residual.sats * source.purchasePrice.centsPerBtc, SATS_PER_BTC),
  );
  if (!invested.isOk) return invested;

  return ok({
    id,
    accountId: source.accountId,
    fifoSequence: source.fifoSequence,
    purchasedAt: source.purchasedAt,
    invested: invested.value,
    purchasePrice: source.purchasePrice,
    sats: residual,
    status: 'ACTIVE',
    origin: 'REINVESTMENT',
    sourceInvestmentId: source.id,
    closedAt: null,
  });
}

export function closeInvestment(investment: Investment, closedAt: Date): Investment {
  return { ...investment, status: 'CLOSED', closedAt };
}
