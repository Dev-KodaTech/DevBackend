import { describe, expect, it } from 'vitest';
import { divideCeil, divideFloor, divideTrunc } from '../../../src/domain/integer-math';

describe('divideFloor', () => {
  it('arredonda para −∞ com dividendo negativo e resto', () => {
    expect(divideFloor(-1239n, 1000n)).toBe(-2n);
  });

  it('equivale ao truncamento para positivos', () => {
    expect(divideFloor(1239n, 1000n)).toBe(1n);
  });

  it('não altera divisões exatas negativas', () => {
    expect(divideFloor(-2000n, 1000n)).toBe(-2n);
  });

  it('variação total da carteira: −1,239 % → −124 bp', () => {
    expect(divideFloor((98761n - 100000n) * 10_000n, 100000n)).toBe(-124n);
  });
});

describe('divideCeil', () => {
  it('arredonda para +∞ com resto', () => {
    // venda de R$ 100,00 a R$ 350.000,00 → 0,00028572 BTC
    expect(divideCeil(10000n * 100_000_000n, 35_000_000n)).toBe(28572n);
  });

  it('não altera divisões exatas', () => {
    expect(divideCeil(28571428n, 1n)).toBe(28571428n);
    expect(divideCeil(100_000_000n, 100_000_000n)).toBe(1n);
  });

  it('arredonda frações mínimas para cima', () => {
    expect(divideCeil(28571428n, 100000000n)).toBe(1n);
  });
});

describe('divideTrunc', () => {
  it('divisão nativa para operandos ≥ 0', () => {
    // compra de R$ 100,00 a R$ 350.000,00 → 0,00028571 BTC
    expect(divideTrunc(10000n * 100_000_000n, 35_000_000n)).toBe(28571n);
    expect(divideTrunc(0n, 7n)).toBe(0n);
  });
});
