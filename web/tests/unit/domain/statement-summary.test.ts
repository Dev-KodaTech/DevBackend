import { describe, expect, it } from 'vitest';
import { btc } from '../../../src/domain/bitcoin-amount';
import type { StatementEntry, StatementEntryType } from '../../../src/domain/models';
import { money } from '../../../src/domain/money';
import { totalsByType } from '../../../src/domain/statement-summary';

const entry = (id: string, type: StatementEntryType, cents: bigint): StatementEntry => ({
  id,
  type,
  amount: money(cents),
  btcAmount: type === 'DEPOSIT' ? null : btc(1n),
  price: type === 'DEPOSIT' ? null : money(1n),
  occurredAt: new Date('2026-11-01T15:52:00.000Z'),
});

describe('totalsByType', () => {
  it('conta e soma em centavos por tipo', () => {
    const totals = totalsByType([
      entry('1', 'DEPOSIT', 300000n),
      entry('2', 'DEPOSIT', 250000n),
      entry('3', 'PURCHASE', 350000n),
      entry('4', 'DEPOSIT', 2000000n),
      entry('5', 'DEPOSIT', 3500000n),
      entry('6', 'PURCHASE', 1800000n),
      entry('7', 'REDEMPTION', 1149186n),
      entry('8', 'REINVESTMENT', 1000306n),
    ]);
    expect(totals.DEPOSIT).toEqual({ count: 4, amount: money(6050000n) });
    expect(totals.PURCHASE).toEqual({ count: 2, amount: money(2150000n) });
    expect(totals.REDEMPTION).toEqual({ count: 1, amount: money(1149186n) });
    expect(totals.REINVESTMENT).toEqual({ count: 1, amount: money(1000306n) });
  });

  it('sem movimentações → todos os tipos zerados', () => {
    expect(totalsByType([]).DEPOSIT).toEqual({ count: 0, amount: money(0n) });
  });
});
