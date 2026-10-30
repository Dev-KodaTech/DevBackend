import { describe, expect, it } from 'vitest';
import { err, ok, type Result } from '../../../src/domain/result';

describe('Result', () => {
  it('ok carrega o valor', () => {
    const result = ok(42);
    expect(result).toEqual({ isOk: true, value: 42 });
  });

  it('err carrega o erro', () => {
    const result = err('falhou');
    expect(result).toEqual({ isOk: false, error: 'falhou' });
  });

  it('isOk permite narrowing', () => {
    const parse = (text: string): Result<number, 'NaN'> => {
      const value = Number(text);
      return Number.isNaN(value) ? err('NaN') : ok(value);
    };
    const good = parse('7');
    const bad = parse('x');
    if (good.isOk) expect(good.value).toBe(7);
    else expect.unreachable();
    if (!bad.isOk) expect(bad.error).toBe('NaN');
    else expect.unreachable();
  });
});
