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
import type {
  InvalidAmount,
  RedemptionExceedsAvailable,
} from '../../../shared/domain/domain-error.js';
import { LedgerEntry } from '../../../shared/domain/ledger-entry.js';
import { Money } from '../../../shared/domain/money.js';
import type { BtcPrice } from '../../../shared/domain/quote.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import { planRedemption } from '../domain/redemption.js';

export type RedeemBitcoinInput = {
  readonly accountId: string;
  /** Decimal da API, ex.: `"200.00"`. */
  readonly amount: string;
  readonly requestId: string;
};

export type RedeemBitcoinOutput = {
  /** `operationId` compartilhado pelas linhas `REDEMPTION` e `REINVESTMENT`. */
  readonly redemptionId: string;
  readonly amountRedeemed: Money;
  readonly btcSold: BitcoinAmount;
  /** Cotação de compra usada. */
  readonly price: BtcPrice;
  readonly occurredAt: Date;
  readonly balance: Money;
  readonly closedInvestmentIds: readonly string[];
  readonly reinvestment: {
    readonly investmentId: string;
    readonly btcAmount: BitcoinAmount;
    readonly amountInvested: Money;
    /** Cotação original herdada. */
    readonly price: BtcPrice;
    readonly purchasedAt: Date;
  } | null;
};

export type RedeemBitcoinError =
  | InvalidAmount
  | RedemptionExceedsAvailable
  | QuoteUnavailable
  | Unauthenticated
  | PersistenceFailure;

export class RedeemBitcoin {
  constructor(
    private readonly getCurrentQuote: Pick<GetCurrentQuote, 'execute'>,
    private readonly unitOfWork: FinancialUnitOfWork,
    private readonly notificationQueue: NotificationQueue,
    private readonly clock: Clock,
    private readonly idGenerator: IdGenerator,
    private readonly logger: Logger,
  ) {}

  async execute(
    input: RedeemBitcoinInput,
  ): Promise<Result<RedeemBitcoinOutput, RedeemBitcoinError>> {
    const amount = Money.fromDecimalString(input.amount);
    if (!amount.isOk) return amount;

    // A cotação é obtida antes da transação para não segurar o lock da conta durante a busca.
    const quote = await this.getCurrentQuote.execute();
    if (!quote.isOk) return quote;
    const price = quote.value.buyPrice;

    const operationId = this.idGenerator.next();
    const redemptionEntryId = this.idGenerator.next();
    const reinvestmentId = this.idGenerator.next();
    const reinvestmentEntryId = this.idGenerator.next();
    const occurredAt = this.clock.now();

    const committed = await this.unitOfWork.runForAccount(input.accountId, async (tx) => {
      const plan = planRedemption(
        amount.value,
        price,
        await tx.listActiveInvestments(),
        occurredAt,
        reinvestmentId,
      );
      if (!plan.isOk) return plan;
      const { toSell, credit, closedInvestments, reinvestment } = plan.value;

      const redemptionEntry = LedgerEntry.redemption({
        id: redemptionEntryId,
        accountId: input.accountId,
        operationId,
        amount: credit,
        sats: toSell,
        price,
        occurredAt,
      });
      if (!redemptionEntry.isOk) return redemptionEntry;

      let reinvestmentEntry: LedgerEntry | null = null;
      if (reinvestment !== null) {
        const entry = LedgerEntry.reinvestment({
          id: reinvestmentEntryId,
          accountId: input.accountId,
          operationId,
          amount: reinvestment.invested,
          sats: reinvestment.sats,
          price: reinvestment.purchasePrice,
          investmentId: reinvestment.id,
          occurredAt,
        });
        if (!entry.isOk) return entry;
        reinvestmentEntry = entry.value;
      }

      // Os originais são encerrados antes de o reinvestimento ocupar a mesma posição FIFO.
      for (const closed of closedInvestments) {
        await tx.closeInvestment(closed.id, occurredAt);
      }
      if (reinvestment !== null) await tx.createInvestment(reinvestment);

      const balance = tx.account.balance.add(credit);
      await tx.setBalance(balance);
      await tx.appendLedgerEntry(redemptionEntry.value);
      if (reinvestmentEntry !== null) await tx.appendLedgerEntry(reinvestmentEntry);

      return ok({ toSell, balance, closedInvestments, reinvestment, account: tx.account });
    });
    if (!committed.isOk) return committed;

    const { toSell, balance, closedInvestments, reinvestment, account } = committed.value;
    const enqueued = await this.notificationQueue.enqueue({
      name: 'redemption-confirmation',
      data: {
        operationId,
        accountId: account.id,
        email: account.email,
        name: account.name,
        amountRedeemed: amount.value.toDecimalString(),
        btcSold: toSell.toDecimalString(),
        occurredAt: occurredAt.toISOString(),
        requestId: input.requestId,
      },
    });
    if (!enqueued.isOk) {
      this.logger.error(
        { err: enqueued.error.cause, operationId, requestId: input.requestId },
        'Falha ao enfileirar o e-mail de resgate',
      );
    }

    return ok({
      redemptionId: operationId,
      amountRedeemed: amount.value,
      btcSold: toSell,
      price,
      occurredAt,
      balance,
      closedInvestmentIds: closedInvestments.map((closed) => closed.id),
      reinvestment:
        reinvestment === null
          ? null
          : {
              investmentId: reinvestment.id,
              btcAmount: reinvestment.sats,
              amountInvested: reinvestment.invested,
              price: reinvestment.purchasePrice,
              purchasedAt: reinvestment.purchasedAt,
            },
    });
  }
}
