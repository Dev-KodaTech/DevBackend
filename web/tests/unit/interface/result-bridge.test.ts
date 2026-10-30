import { describe, expect, it, vi } from 'vitest';
import type { ApiError } from '../../../src/application/api-error';
import { err, ok } from '../../../src/domain/result';
import { toMutationFn, toQueryFn, withSession } from '../../../src/interface/queries/result-bridge';

const failure: ApiError = { kind: 'InternalError' };

const rejectionOf = async (promise: Promise<unknown>): Promise<unknown> => {
  try {
    await promise;
  } catch (thrown) {
    return thrown;
  }
  return expect.unreachable('deveria rejeitar');
};

describe('toQueryFn', () => {
  it('devolve value em ok', async () => {
    await expect(toQueryFn(() => Promise.resolve(ok(7)))()).resolves.toBe(7);
  });

  it('lança o próprio valor ApiError (não Error) em err', async () => {
    const thrown = await rejectionOf(toQueryFn(() => Promise.resolve(err(failure)))());
    expect(thrown).toBe(failure);
    expect(thrown).not.toBeInstanceOf(Error);
  });

  it('com sessão ativa chama ensureActive antes da porta', async () => {
    const calls: string[] = [];
    const session = {
      ensureActive: () => {
        calls.push('ensureActive');
        return true;
      },
    };
    const port = () => {
      calls.push('port');
      return Promise.resolve(ok('dado'));
    };
    await expect(toQueryFn(port, { session })()).resolves.toBe('dado');
    expect(calls).toEqual(['ensureActive', 'port']);
  });

  it('com sessão expirada devolve Unauthenticated sem invocar a porta', async () => {
    const port = vi.fn(() => Promise.resolve(ok('dado')));
    const thrown = await rejectionOf(toQueryFn(port, { session: { ensureActive: () => false } })());
    expect(thrown).toEqual({ kind: 'Unauthenticated' });
    expect(port).not.toHaveBeenCalled();
  });
});

describe('toMutationFn', () => {
  it('repassa a entrada e devolve value em ok', async () => {
    const port = vi.fn((input: number) => Promise.resolve(ok(input * 2)));
    await expect(toMutationFn(port)(21)).resolves.toBe(42);
    expect(port).toHaveBeenCalledWith(21);
  });

  it('lança o valor ApiError em err', async () => {
    const thrown = await rejectionOf(toMutationFn(() => Promise.resolve(err(failure)))(1));
    expect(thrown).toBe(failure);
  });

  it('com sessão expirada não invoca a porta', async () => {
    const port = vi.fn(() => Promise.resolve(ok(1)));
    const thrown = await rejectionOf(
      toMutationFn(port, { session: { ensureActive: () => false } })('x'),
    );
    expect(thrown).toEqual({ kind: 'Unauthenticated' });
    expect(port).not.toHaveBeenCalled();
  });
});

describe('withSession', () => {
  it('devolve Result (sem lançar) quando expirada', async () => {
    const guarded = withSession({ ensureActive: () => false }, () => Promise.resolve(ok(1)));
    await expect(guarded()).resolves.toEqual({ isOk: false, error: { kind: 'Unauthenticated' } });
  });
});
