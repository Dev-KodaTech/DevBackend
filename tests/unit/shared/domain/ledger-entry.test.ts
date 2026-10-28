import { describe, expect, it } from 'vitest';

import { BitcoinAmount } from '../../../../src/shared/domain/bitcoin-amount.js';
import { LedgerEntry } from '../../../../src/shared/domain/ledger-entry.js';
import { Money } from '../../../../src/shared/domain/money.js';
import { BtcPrice } from '../../../../src/shared/domain/quote.js';
import type { Result } from '../../../../src/shared/domain/result.js';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error('esperava ok');
  return result.value;
};

const money = (cents: bigint) => unwrap(Money.fromCents(cents));
const sats = (value: bigint) => unwrap(BitcoinAmount.fromSats(value));
const price = unwrap(BtcPrice.fromCentsPerBtc(50_000_000n));
const base = {
  id: 'entry-1',
  accountId: 'account-1',
  operationId: 'operation-1',
  occurredAt: new Date('2026-10-27T13:00:00.000Z'),
};

describe('LedgerEntry', () => {
  it('deposit exige valor > 0 e não tem sats, preço nem investimento', () => {
    const entry = unwrap(LedgerEntry.deposit({ ...base, amount: money(10000n) }));

    expect(entry).toMatchObject({ type: 'DEPOSIT', sats: null, price: null, investmentId: null });
    expect(entry.amount.cents).toBe(10000n);
    expect(LedgerEntry.deposit({ ...base, amount: money(0n) })).toEqual({
      isOk: false,
      error: { kind: 'InvalidAmount' },
    });
  });

  it('purchase exige valor > 0 e sats > 0', () => {
    const input = { ...base, price, investmentId: 'investment-1' };
    const entry = unwrap(
      LedgerEntry.purchase({ ...input, amount: money(50000n), sats: sats(100000n) }),
    );

    expect(entry).toMatchObject({ type: 'PURCHASE', investmentId: 'investment-1', price });
    expect(entry.sats?.sats).toBe(100000n);
    expect(LedgerEntry.purchase({ ...input, amount: money(0n), sats: sats(1n) }).isOk).toBe(false);
    expect(LedgerEntry.purchase({ ...input, amount: money(1n), sats: sats(0n) }).isOk).toBe(false);
  });

  it('redemption exige valor > 0 e sats > 0 e não referencia investimento', () => {
    const entry = unwrap(
      LedgerEntry.redemption({ ...base, price, amount: money(20000n), sats: sats(40000n) }),
    );

    expect(entry).toMatchObject({ type: 'REDEMPTION', investmentId: null });
    expect(LedgerEntry.redemption({ ...base, price, amount: money(0n), sats: sats(1n) }).isOk).toBe(
      false,
    );
    expect(LedgerEntry.redemption({ ...base, price, amount: money(1n), sats: sats(0n) }).isOk).toBe(
      false,
    );
  });

  it('reinvestment aceita valor zero mas exige sats > 0', () => {
    const input = { ...base, price, investmentId: 'investment-2' };
    const entry = unwrap(LedgerEntry.reinvestment({ ...input, amount: money(0n), sats: sats(1n) }));

    expect(entry).toMatchObject({ type: 'REINVESTMENT', investmentId: 'investment-2' });
    expect(entry.amount.cents).toBe(0n);
    expect(LedgerEntry.reinvestment({ ...input, amount: money(1n), sats: sats(0n) }).isOk).toBe(
      false,
    );
  });
});
