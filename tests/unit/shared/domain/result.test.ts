import { describe, expect, it } from 'vitest';

import { err, ok, type Result } from '../../../../src/shared/domain/result.js';

describe('Result', () => {
  it('ok carrega o valor', () => {
    const result = ok(42);

    expect(result.isOk).toBe(true);
    expect(result.value).toBe(42);
  });

  it('ok sem argumento representa sucesso sem valor', () => {
    const result = ok();

    expect(result.isOk).toBe(true);
    expect(result.value).toBeUndefined();
  });

  it('err carrega o erro', () => {
    const result = err({ kind: 'Boom' });

    expect(result.isOk).toBe(false);
    expect(result.error).toEqual({ kind: 'Boom' });
  });

  it('isOk faz o narrowing entre value e error', () => {
    const parse = (input: string): Result<number, string> =>
      /^\d+$/.test(input) ? ok(Number(input)) : err('not a number');

    const success = parse('7');
    const failure = parse('x');

    if (!success.isOk) throw new Error('esperava ok');
    expect(success.value + 1).toBe(8);

    if (failure.isOk) throw new Error('esperava err');
    expect(failure.error).toBe('not a number');
  });
});
