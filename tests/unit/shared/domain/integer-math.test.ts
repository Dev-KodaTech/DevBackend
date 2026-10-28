import { describe, expect, it } from 'vitest';

import { divideCeil, divideFloor } from '../../../../src/shared/domain/integer-math.js';

describe('divideFloor', () => {
  it('arredonda para baixo', () => {
    expect(divideFloor(7n, 2n)).toBe(3n);
    expect(divideFloor(1n, 3n)).toBe(0n);
  });

  it('divisão exata não arredonda', () => {
    expect(divideFloor(8n, 2n)).toBe(4n);
    expect(divideFloor(0n, 5n)).toBe(0n);
  });
});

describe('divideCeil', () => {
  it('arredonda para cima', () => {
    expect(divideCeil(7n, 2n)).toBe(4n);
    expect(divideCeil(1n, 3n)).toBe(1n);
  });

  it('divisão exata não arredonda', () => {
    expect(divideCeil(8n, 2n)).toBe(4n);
    expect(divideCeil(0n, 5n)).toBe(0n);
    expect(divideCeil(2_000_000_000_000n, 50_000_000n)).toBe(40_000n);
  });
});
