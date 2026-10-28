import { describe, expect, it } from 'vitest';

import type { BalanceReader } from '../../../../../src/modules/wallet/application/balance-reader.js';
import { GetBalance } from '../../../../../src/modules/wallet/application/get-balance.js';
import {
  persistenceFailure,
  unauthenticated,
} from '../../../../../src/shared/application/app-error.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { err, ok, type Result } from '../../../../../src/shared/domain/result.js';

const ACCOUNT_ID = '0192f0c4-0000-7000-8000-000000000001';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};
const money = (cents: bigint) => unwrap(Money.fromCents(cents));

const readerReturning = (result: Awaited<ReturnType<BalanceReader['getBalance']>>) => {
  const calls: string[] = [];
  const reader: BalanceReader = {
    getBalance: (accountId) => {
      calls.push(accountId);
      return Promise.resolve(result);
    },
  };
  return { reader, calls };
};

describe('GetBalance', () => {
  it('devolve o saldo lido pela porta como Money', async () => {
    const { reader, calls } = readerReturning(ok(money(15050n)));

    const result = unwrap(await new GetBalance(reader).execute({ accountId: ACCOUNT_ID }));

    expect(result.balance).toBeInstanceOf(Money);
    expect(result.balance.cents).toBe(15050n);
    expect(calls).toEqual([ACCOUNT_ID]);
  });

  it('conta nova → saldo zero', async () => {
    const { reader } = readerReturning(ok(Money.ZERO));

    const result = unwrap(await new GetBalance(reader).execute({ accountId: ACCOUNT_ID }));

    expect(result.balance.toDecimalString()).toBe('0.00');
  });

  it('propaga PersistenceFailure', async () => {
    const { reader } = readerReturning(err(persistenceFailure()));

    const result = await new GetBalance(reader).execute({ accountId: ACCOUNT_ID });

    expect(result).toEqual(err(persistenceFailure()));
  });

  it('propaga Unauthenticated quando a conta não existe', async () => {
    const { reader } = readerReturning(err(unauthenticated()));

    const result = await new GetBalance(reader).execute({ accountId: ACCOUNT_ID });

    expect(result).toEqual(err(unauthenticated()));
  });
});
