import type { NotificationQueue } from '../../notifications/application/notification-queue.js';
import type { GetCurrentQuote } from '../../quotes/application/get-current-quote.js';
import type {
  PersistenceFailure,
  QuoteUnavailable,
  Unauthenticated,
} from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import type { FinancialUnitOfWork } from '../../../shared/application/financial-unit-of-work.js';
import type { IdGenerator } from '../../../shared/application/id-generator.js';
import type { Logger } from '../../../shared/application/logger.js';
import type { BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import type { InsufficientBalance, InvalidAmount } from '../../../shared/domain/domain-error.js';
import { LedgerEntry } from '../../../shared/domain/ledger-entry.js';
import { Money } from '../../../shared/domain/money.js';
import type { BtcPrice } from '../../../shared/domain/quote.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import { createPurchaseInvestment } from '../domain/investment.js';
import { calculatePurchase } from '../domain/purchase.js';

export type PurchaseBitcoinInput = {
  readonly accountId: string;
  /** Decimal da API, ex.: `"500.00"`. */
  readonly amount: string;
  readonly requestId: string;
};

export type PurchaseBitcoinOutput = {
  readonly investmentId: string;
  readonly amountInvested: Money;
  readonly btcAmount: BitcoinAmount;
  /** Cotação de venda usada. */
  readonly price: BtcPrice;
  readonly purchasedAt: Date;
  readonly balance: Money;
};

export type PurchaseBitcoinError =
  InvalidAmount | InsufficientBalance | QuoteUnavailable | Unauthenticated | PersistenceFailure;

export class PurchaseBitcoin {
  constructor(
    private readonly getCurrentQuote: Pick<GetCurrentQuote, 'execute'>,
    private readonly unitOfWork: FinancialUnitOfWork,
    private readonly notificationQueue: NotificationQueue,
    private readonly clock: Clock,
    private readonly idGenerator: IdGenerator,
    private readonly logger: Logger,
  ) {}

  async execute(
    input: PurchaseBitcoinInput,
  ): Promise<Result<PurchaseBitcoinOutput, PurchaseBitcoinError>> {
    const amount = Money.fromDecimalString(input.amount);
    if (!amount.isOk) return amount;

    // A cotação é obtida antes da transação para não segurar o lock da conta durante a busca.
    const quote = await this.getCurrentQuote.execute();
    if (!quote.isOk) return quote;
    const price = quote.value.sellPrice;

    const investmentId = this.idGenerator.next();
    const entryId = this.idGenerator.next();
    const operationId = this.idGenerator.next();
    const purchasedAt = this.clock.now();

    const committed = await this.unitOfWork.runForAccount(input.accountId, async (tx) => {
      const purchase = calculatePurchase(amount.value, price, tx.account.balance);
      if (!purchase.isOk) return purchase;
      const { sats, newBalance } = purchase.value;

      const investment = createPurchaseInvestment({
        id: investmentId,
        accountId: input.accountId,
        fifoSequence: await tx.nextFifoSequence(),
        purchasedAt,
        invested: amount.value,
        purchasePrice: price,
        sats,
      });
      if (!investment.isOk) return investment;

      const entry = LedgerEntry.purchase({
        id: entryId,
        accountId: input.accountId,
        operationId,
        amount: amount.value,
        sats,
        price,
        investmentId,
        occurredAt: purchasedAt,
      });
      if (!entry.isOk) return entry;

      await tx.setBalance(newBalance);
      await tx.createInvestment(investment.value);
      await tx.appendLedgerEntry(entry.value);
      return ok({ sats, balance: newBalance, account: tx.account });
    });
    if (!committed.isOk) return committed;

    const { sats, balance, account } = committed.value;
    const enqueued = await this.notificationQueue.enqueue({
      name: 'purchase-confirmation',
      data: {
        operationId,
        accountId: account.id,
        email: account.email,
        name: account.name,
        amountInvested: amount.value.toDecimalString(),
        btcAmount: sats.toDecimalString(),
        price: price.toDecimalString(),
        occurredAt: purchasedAt.toISOString(),
        requestId: input.requestId,
      },
    });
    if (!enqueued.isOk) {
      this.logger.error(
        { err: enqueued.error.cause, operationId, requestId: input.requestId },
        'Falha ao enfileirar o e-mail de compra',
      );
    }

    return ok({
      investmentId,
      amountInvested: amount.value,
      btcAmount: sats,
      price,
      purchasedAt,
      balance,
    });
  }
}
