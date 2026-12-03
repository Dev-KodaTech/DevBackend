import { btc, type BitcoinAmount } from './bitcoin-amount';
import { divideFloor } from './integer-math';
import type { Investment, Position } from './models';
import { addMoney, subtractMoney, ZERO_MONEY, type Money } from './money';

export type Direction = 'up' | 'down' | 'flat';

/** Resumo da carteira do Dashboard (data-model.md §3), derivado só da posição. */
export interface WalletSummary {
  readonly totalInvested: Money;
  readonly currentGrossValue: Money;
  readonly result: Money;
  /** Pontos-base arredondados para −∞; `undefined` se nada foi investido. */
  readonly variationBp: bigint | undefined;
  readonly direction: Direction;
}

export const directionOf = (value: bigint): Direction =>
  value > 0n ? 'up' : value < 0n ? 'down' : 'flat';

/** Direção do percentual da API (`"-1.00"`, `"0.00"`, `"10.00"`), sem reconversão numérica. */
export const directionFromPercentString = (text: string): Direction => {
  if (/^-?0+\.0+$/.test(text)) return 'flat';
  return text.startsWith('-') ? 'down' : 'up';
};

/** Somas exatas em centavos; lista vazia → `null` (convite para comprar). */
export const summarize = (investments: readonly Investment[]): WalletSummary | null => {
  if (investments.length === 0) return null;
  const totalInvested = investments.reduce((sum, i) => addMoney(sum, i.amountInvested), ZERO_MONEY);
  const currentGrossValue = investments.reduce(
    (sum, i) => addMoney(sum, i.currentGrossValue),
    ZERO_MONEY,
  );
  const result = subtractMoney(currentGrossValue, totalInvested);
  return {
    totalInvested,
    currentGrossValue,
    result,
    variationBp:
      totalInvested.cents === 0n
        ? undefined
        : divideFloor(result.cents * 10_000n, totalInvested.cents),
    direction: directionOf(result.cents),
  };
};

/** Disponível para resgate (FR-034): soma exata dos valores brutos atuais da posição. */
export const availableForRedemption = (position: Position): Money =>
  position.investments.reduce((sum, i) => addMoney(sum, i.currentGrossValue), ZERO_MONEY);

/** Patrimônio total e a fatia de cada parte, em pontos-base que somam exatamente 10.000. */
export interface Allocation {
  readonly total: Money;
  readonly cashShareBp: bigint;
  readonly bitcoinShareBp: bigint;
}

/** Saldo em reais + valor bruto atual em BTC; `null` quando não há patrimônio a dividir. */
export const allocate = (cash: Money, bitcoin: Money): Allocation | null => {
  if (cash.cents < 0n || bitcoin.cents < 0n) return null;
  const total = addMoney(cash, bitcoin);
  if (total.cents === 0n) return null;
  const cashShareBp = divideFloor(cash.cents * 10_000n, total.cents);
  return { total, cashShareBp, bitcoinShareBp: 10_000n - cashShareBp };
};

/** Soma exata (satoshis) do BTC de todos os investimentos da posição. */
export const totalBitcoin = (investments: readonly Investment[]): BitcoinAmount =>
  btc(investments.reduce((sum, i) => sum + i.btcAmount.satoshis, 0n));
