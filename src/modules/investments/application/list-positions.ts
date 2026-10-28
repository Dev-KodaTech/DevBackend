import type { GetCurrentQuote } from '../../quotes/application/get-current-quote.js';
import type {
  PersistenceFailure,
  QuoteUnavailable,
} from '../../../shared/application/app-error.js';
import type { BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import type { Money } from '../../../shared/domain/money.js';
import type { BtcPrice } from '../../../shared/domain/quote.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import {
  calculateGrossValue,
  calculateVariationBasisPoints,
  formatBasisPoints,
} from '../domain/position.js';
import type { InvestmentReader } from './investment-reader.js';

export type ListPositionsInput = { readonly accountId: string };

export type Position = {
  readonly id: string;
  readonly purchasedAt: Date;
  readonly amountInvested: Money;
  readonly btcAmount: BitcoinAmount;
  readonly purchasePrice: BtcPrice;
  /** Percentual com sinal e 2 casas, ex.: `"-1.00"`. */
  readonly priceVariationPercent: string;
  /** Valor bruto pela cotação de compra atual. */
  readonly currentGrossValue: Money;
};

export type ListPositionsOutput = {
  /** Ordem FIFO (mais antigo primeiro). */
  readonly investments: readonly Position[];
  readonly quote: { readonly buyPrice: BtcPrice; readonly quotedAt: Date };
};

export class ListPositions {
  constructor(
    private readonly getCurrentQuote: Pick<GetCurrentQuote, 'execute'>,
    private readonly investmentReader: InvestmentReader,
  ) {}

  async execute(
    input: ListPositionsInput,
  ): Promise<Result<ListPositionsOutput, QuoteUnavailable | PersistenceFailure>> {
    const quote = await this.getCurrentQuote.execute();
    if (!quote.isOk) return quote;
    const { buyPrice, quotedAt } = quote.value;

    const investments = await this.investmentReader.listActive(input.accountId);
    if (!investments.isOk) return investments;

    const positions = investments.value
      .toSorted((a, b) =>
        a.fifoSequence < b.fifoSequence ? -1 : a.fifoSequence > b.fifoSequence ? 1 : 0,
      )
      .map((investment) => ({
        id: investment.id,
        purchasedAt: investment.purchasedAt,
        amountInvested: investment.invested,
        btcAmount: investment.sats,
        purchasePrice: investment.purchasePrice,
        priceVariationPercent: formatBasisPoints(
          calculateVariationBasisPoints(investment.purchasePrice, buyPrice),
        ),
        currentGrossValue: calculateGrossValue(investment.sats, buyPrice),
      }));

    return ok({ investments: positions, quote: { buyPrice, quotedAt } });
  }
}
