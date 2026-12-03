import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { btc } from '../../../src/domain/bitcoin-amount';
import {
  formatBasisPoints,
  formatBtc,
  formatCivilDate,
  formatDate,
  formatDateTime,
  formatMoney,
  formatPercentString,
  formatShare,
  formatSignedMoney,
  formatTime,
} from '../../../src/domain/format';
import { money } from '../../../src/domain/money';

describe('formatMoney', () => {
  it.each([
    [123456n, 'R$ 1.234,56'],
    [100000000n, 'R$ 1.000.000,00'],
    [0n, 'R$ 0,00'],
    [5n, 'R$ 0,05'],
    [99999999999999999n, 'R$ 999.999.999.999.999,99'],
  ])('%s centavos → %s', (cents, expected) => {
    expect(formatMoney(money(cents))).toBe(expected);
  });

  it('usa o sinal de menos tipográfico em valores negativos', () => {
    expect(formatMoney(money(-1239n))).toBe('−R$ 12,39');
  });
});

describe('formatSignedMoney', () => {
  it.each([
    [5000n, '+R$ 50,00'],
    [-1239n, '−R$ 12,39'],
    [0n, 'R$ 0,00'],
  ])('%s centavos → %s', (cents, expected) => {
    expect(formatSignedMoney(money(cents))).toBe(expected);
  });
});

describe('formatBtc', () => {
  it.each([
    [100000n, '0,00100000 BTC'],
    [0n, '0,00000000 BTC'],
    [28572n, '0,00028572 BTC'],
    [123456789012n, '1.234,56789012 BTC'],
  ])('%s satoshis → %s', (satoshis, expected) => {
    expect(formatBtc(btc(satoshis))).toBe(expected);
  });
});

describe('formatBasisPoints', () => {
  it.each([
    [123n, '+1,23%'],
    [-124n, '−1,24%'],
    [0n, '0,00%'],
    [1000n, '+10,00%'],
    [-5n, '−0,05%'],
  ])('%s bp → %s', (bp, expected) => {
    expect(formatBasisPoints(bp)).toBe(expected);
  });
});

describe('formatShare', () => {
  it.each([
    [8654n, '86,54%'],
    [1346n, '13,46%'],
    [10_000n, '100,00%'],
    [0n, '0,00%'],
  ])('%s bp → %s (sem sinal)', (bp, expected) => {
    expect(formatShare(bp)).toBe(expected);
  });
});

describe('formatPercentString', () => {
  it.each([
    ['-1.00', '−1,00%'],
    ['10.00', '+10,00%'],
    ['0.00', '0,00%'],
    ['-0.00', '0,00%'],
    ['1234.50', '+1.234,50%'],
  ])('%s → %s', (text, expected) => {
    expect(formatPercentString(text)).toBe(expected);
  });
});

describe.each(['UTC', 'Asia/Tokyo'])('datas com TZ do processo = %s', (tz) => {
  const original = process.env.TZ;
  beforeEach(() => {
    process.env.TZ = tz;
  });
  afterEach(() => {
    process.env.TZ = original;
  });

  const instant = new Date('2026-10-30T16:10:00Z');

  it('formatDateTime sempre em America/Sao_Paulo', () => {
    expect(formatDateTime(instant)).toBe('30/10/2026 13:10');
  });

  it('formatTime sempre em America/Sao_Paulo', () => {
    expect(formatTime(instant)).toBe('13:10');
  });

  it('formatDate sempre em America/Sao_Paulo', () => {
    expect(formatDate(instant)).toBe('30/10/2026');
    expect(formatDate(new Date('2026-10-31T02:30:00Z'))).toBe('30/10/2026');
  });
});

describe('formatCivilDate', () => {
  it('reordena sem conversão de fuso', () => {
    expect(formatCivilDate('2026-10-01')).toBe('01/10/2026');
  });
});
