import { describe, expect, it } from 'vitest';
import { money } from '../../../src/domain/money';
import { spreadOf } from '../../../src/domain/spread';

describe('spreadOf', () => {
  it('compra R$ 333.909,00 e venda R$ 334.189,00 → R$ 280,00 e 8 bp (0,08%)', () => {
    expect(spreadOf(money(33390900n), money(33418900n))).toEqual({
      amount: money(28000n),
      bp: 8n,
    });
  });

  it('compra R$ 350.000,00 e venda R$ 500.000,00 → R$ 150.000,00 e 4285 bp (para baixo)', () => {
    expect(spreadOf(money(35000000n), money(50000000n))).toEqual({
      amount: money(15000000n),
      bp: 4285n,
    });
  });

  it('cotação de compra zero → percentual indefinido', () => {
    expect(spreadOf(money(0n), money(100n)).bp).toBeNull();
  });
});
