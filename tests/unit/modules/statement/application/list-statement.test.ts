import { beforeEach, describe, expect, it } from 'vitest';

import { ListStatement } from '../../../../../src/modules/statement/application/list-statement.js';
import type { StatementReader } from '../../../../../src/modules/statement/application/statement-reader.js';
import { persistenceFailure } from '../../../../../src/shared/application/app-error.js';
import { LedgerEntry } from '../../../../../src/shared/domain/ledger-entry.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { err, ok, type Result } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';

const ACCOUNT_ID = '0192f0c4-0000-7000-8000-000000000001';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};

const deposit = unwrap(
  LedgerEntry.deposit({
    id: '0192f0c4-0000-7000-8000-0000000000aa',
    accountId: ACCOUNT_ID,
    operationId: '0192f0c4-0000-7000-8000-0000000000ab',
    amount: unwrap(Money.fromDecimalString('100.00')),
    occurredAt: new Date('2026-10-20T12:00:00.000Z'),
  }),
);

type ReaderCall = { accountId: string; startInclusive: Date; endExclusive: Date };

describe('ListStatement', () => {
  let calls: ReaderCall[];
  let stored: Result<LedgerEntry[], ReturnType<typeof persistenceFailure>>;
  // 2026-10-27 10:00 em São Paulo.
  const clock = new FakeClock('2026-10-27T13:00:00.000Z');

  const reader: StatementReader = {
    list: (accountId, startInclusive, endExclusive) => {
      calls.push({ accountId, startInclusive, endExclusive });
      return Promise.resolve(stored);
    },
  };

  const listStatement = (query: { from?: string; to?: string } = {}) =>
    new ListStatement(reader, clock).execute({ accountId: ACCOUNT_ID, ...query });

  beforeEach(() => {
    calls = [];
    stored = ok([deposit]);
  });

  it('sem datas: consulta [início de hoje − 89 em SP, início de amanhã em SP) e devolve o intervalo', async () => {
    const result = unwrap(await listStatement());

    expect(calls).toEqual([
      {
        accountId: ACCOUNT_ID,
        startInclusive: new Date('2026-07-30T03:00:00.000Z'),
        endExclusive: new Date('2026-10-28T03:00:00.000Z'),
      },
    ]);
    expect(result.from.toString()).toBe('2026-07-30');
    expect(result.to.toString()).toBe('2026-10-27');
    expect(result.entries).toEqual([deposit]);
  });

  it('com from e to: fim exclusivo é o início do dia seguinte a to', async () => {
    const result = unwrap(await listStatement({ from: '2026-10-01', to: '2026-10-15' }));

    expect(calls[0]?.startInclusive).toEqual(new Date('2026-10-01T03:00:00.000Z'));
    expect(calls[0]?.endExclusive).toEqual(new Date('2026-10-16T03:00:00.000Z'));
    expect(result.from.toString()).toBe('2026-10-01');
    expect(result.to.toString()).toBe('2026-10-15');
  });

  it.each([
    { from: '2026-13-01' },
    { to: '27/10/2026' },
    { from: '2026-02-30' },
    { from: '2026-10-27', to: '2026-01-01' },
    { from: '2025-10-26', to: '2026-10-27' },
  ])('%o → InvalidDateRange sem consultar o reader', async (query) => {
    const result = await listStatement(query);

    expect(result).toEqual(err({ kind: 'InvalidDateRange' }));
    expect(calls).toHaveLength(0);
  });

  it('propaga PersistenceFailure do reader', async () => {
    stored = err(persistenceFailure());

    expect(await listStatement()).toEqual(err(persistenceFailure()));
  });
});
