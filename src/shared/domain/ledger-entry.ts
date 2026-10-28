import type { BitcoinAmount } from './bitcoin-amount.js';
import { invalidAmount, type InvalidAmount } from './domain-error.js';
import type { Money } from './money.js';
import type { BtcPrice } from './quote.js';
import { err, ok, type Result } from './result.js';

export type LedgerEntryType = 'DEPOSIT' | 'PURCHASE' | 'REDEMPTION' | 'REINVESTMENT';

type LedgerEntryProps = {
  readonly id: string;
  readonly accountId: string;
  /** Agrupa as entradas de uma mesma operação (resgate + reinvestimento) e serve de `jobId` do e-mail. */
  readonly operationId: string;
  readonly type: LedgerEntryType;
  /** `> 0` (≥ 0 em `REINVESTMENT`). */
  readonly amount: Money;
  /** Obrigatório em `PURCHASE`, `REDEMPTION`, `REINVESTMENT`; nulo em `DEPOSIT`. */
  readonly sats: BitcoinAmount | null;
  /** Cotação usada; nulo em `DEPOSIT`. */
  readonly price: BtcPrice | null;
  /** `PURCHASE`/`REINVESTMENT`: investimento criado. */
  readonly investmentId: string | null;
  readonly occurredAt: Date;
};

type EntryBase = Pick<LedgerEntryProps, 'id' | 'accountId' | 'operationId' | 'occurredAt'>;
type TradeInput = EntryBase & { amount: Money; sats: BitcoinAmount; price: BtcPrice };

/** Movimentação do extrato; insert-only. */
export class LedgerEntry {
  readonly id: string;
  readonly accountId: string;
  readonly operationId: string;
  readonly type: LedgerEntryType;
  readonly amount: Money;
  readonly sats: BitcoinAmount | null;
  readonly price: BtcPrice | null;
  readonly investmentId: string | null;
  readonly occurredAt: Date;

  private constructor(props: LedgerEntryProps) {
    this.id = props.id;
    this.accountId = props.accountId;
    this.operationId = props.operationId;
    this.type = props.type;
    this.amount = props.amount;
    this.sats = props.sats;
    this.price = props.price;
    this.investmentId = props.investmentId;
    this.occurredAt = props.occurredAt;
  }

  static deposit(input: EntryBase & { amount: Money }): Result<LedgerEntry, InvalidAmount> {
    if (input.amount.isZero()) return err(invalidAmount());
    return ok(
      new LedgerEntry({ ...input, type: 'DEPOSIT', sats: null, price: null, investmentId: null }),
    );
  }

  static purchase(
    input: TradeInput & { investmentId: string },
  ): Result<LedgerEntry, InvalidAmount> {
    if (input.amount.isZero() || input.sats.isZero()) return err(invalidAmount());
    return ok(new LedgerEntry({ ...input, type: 'PURCHASE' }));
  }

  static redemption(input: TradeInput): Result<LedgerEntry, InvalidAmount> {
    if (input.amount.isZero() || input.sats.isZero()) return err(invalidAmount());
    return ok(new LedgerEntry({ ...input, type: 'REDEMPTION', investmentId: null }));
  }

  static reinvestment(
    input: TradeInput & { investmentId: string },
  ): Result<LedgerEntry, InvalidAmount> {
    if (input.sats.isZero()) return err(invalidAmount());
    return ok(new LedgerEntry({ ...input, type: 'REINVESTMENT' }));
  }
}
