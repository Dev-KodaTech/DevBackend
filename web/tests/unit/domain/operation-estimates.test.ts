import { describe, expect, it } from 'vitest';
import { money } from '../../../src/domain/money';
import { percentOf, shareOf } from '../../../src/domain/operation-estimates';

describe('percentOf', () => {
  it.each([
    [783142n, 25n, 195785n],
    [783142n, 50n, 391571n],
    [783142n, 75n, 587356n],
    [783142n, 100n, 783142n],
    [1n, 50n, 0n],
  ])('%s centavos × %s%% → %s centavos (para baixo)', (cents, percent, expected) => {
    expect(percentOf(money(cents), percent)).toEqual(money(expected));
  });
});

describe('shareOf', () => {
  it('R$ 2.000,00 de R$ 7.831,42 → 2553 bp (25,53%)', () => {
    expect(shareOf(money(200000n), money(783142n))).toBe(2553n);
  });

  it('o total inteiro → 10.000 bp', () => {
    expect(shareOf(money(783142n), money(783142n))).toBe(10_000n);
  });

  it('acima do total → mais de 10.000 bp (a tela avisa)', () => {
    expect(shareOf(money(200n), money(100n))).toBe(20_000n);
  });

  it('total zero → null', () => {
    expect(shareOf(money(100n), money(0n))).toBeNull();
  });
});
