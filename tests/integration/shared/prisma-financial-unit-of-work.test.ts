import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { BitcoinAmount } from '../../../src/shared/domain/bitcoin-amount.js';
import { LedgerEntry } from '../../../src/shared/domain/ledger-entry.js';
import { Money } from '../../../src/shared/domain/money.js';
import { err, ok, type Result } from '../../../src/shared/domain/result.js';
import { mapPrismaError } from '../../../src/shared/infrastructure/prisma/map-prisma-error.js';
import {
  createPrismaClient,
  type PrismaClient,
} from '../../../src/shared/infrastructure/prisma/prisma-client.js';
import { PrismaFinancialUnitOfWork } from '../../../src/shared/infrastructure/prisma/prisma-financial-unit-of-work.js';
import { insertAccount } from '../../support/db-fixtures.js';
import { FakeClock } from '../../support/fakes/fake-clock.js';
import { SequentialIdGenerator } from '../../support/fakes/sequential-id-generator.js';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};
const money = (cents: bigint) => unwrap(Money.fromCents(cents));
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('PrismaFinancialUnitOfWork', () => {
  let prisma: PrismaClient;
  let unitOfWork: PrismaFinancialUnitOfWork;
  const clock = new FakeClock('2026-10-27T13:00:00.000Z');
  const ids = new SequentialIdGenerator();

  const deposit = (accountId: string, cents: bigint) =>
    unwrap(
      LedgerEntry.deposit({
        id: ids.next(),
        accountId,
        operationId: ids.next(),
        amount: money(cents),
        occurredAt: clock.now(),
      }),
    );

  beforeAll(() => {
    prisma = createPrismaClient(inject('databaseUrl'));
    unitOfWork = new PrismaFinancialUnitOfWork(prisma, clock);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('commita saldo e ledger quando work devolve ok', async () => {
    const account = await insertAccount(prisma, {
      balanceCents: 5000n,
      name: 'Ana',
      email: 'ana@example.com',
    });

    const result = await unitOfWork.runForAccount(account.id, async (tx) => {
      expect(tx.account).toMatchObject({ id: account.id, name: 'Ana', email: 'ana@example.com' });
      expect(tx.account.balance.cents).toBe(5000n);
      await tx.setBalance(tx.account.balance.add(money(10000n)));
      await tx.appendLedgerEntry(deposit(account.id, 10000n));
      return ok('feito');
    });

    expect(result).toEqual({ isOk: true, value: 'feito' });
    const stored = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    expect(stored.balanceCents).toBe(15000n);
    expect(stored.updatedAt).toEqual(clock.now());
    const entries = await prisma.ledgerEntry.findMany({ where: { accountId: account.id } });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      type: 'DEPOSIT',
      amountCents: 10000n,
      sats: null,
      priceCents: null,
      investmentId: null,
      occurredAt: clock.now(),
    });
  });

  it('persiste sats, preço e investimento das entradas de negociação', async () => {
    const account = await insertAccount(prisma, { balanceCents: 50000n });
    const price = await import('../../../src/shared/domain/quote.js').then(({ BtcPrice }) =>
      unwrap(BtcPrice.fromCentsPerBtc(50_000_000n)),
    );
    const investmentId = ids.next();
    const entry = unwrap(
      LedgerEntry.purchase({
        id: ids.next(),
        accountId: account.id,
        operationId: ids.next(),
        amount: money(50000n),
        sats: unwrap(BitcoinAmount.fromSats(100000n)),
        price,
        investmentId,
        occurredAt: clock.now(),
      }),
    );

    await unitOfWork.runForAccount(account.id, async (tx) => {
      await tx.appendLedgerEntry(entry);
      return ok();
    });

    const stored = await prisma.ledgerEntry.findUniqueOrThrow({ where: { id: entry.id } });
    expect(stored).toMatchObject({
      type: 'PURCHASE',
      operationId: entry.operationId,
      amountCents: 50000n,
      sats: 100000n,
      priceCents: 50_000_000n,
      investmentId,
    });
  });

  it('work que devolve err não persiste saldo nem ledger', async () => {
    const account = await insertAccount(prisma, { balanceCents: 5000n });

    const result = await unitOfWork.runForAccount(account.id, async (tx) => {
      await tx.setBalance(money(999999n));
      await tx.appendLedgerEntry(deposit(account.id, 994999n));
      return err({ kind: 'InsufficientBalance' as const });
    });

    expect(result).toEqual({ isOk: false, error: { kind: 'InsufficientBalance' } });
    const stored = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    expect(stored.balanceCents).toBe(5000n);
    expect(await prisma.ledgerEntry.count({ where: { accountId: account.id } })).toBe(0);
  });

  it('serializa execuções concorrentes na mesma conta', async () => {
    const account = await insertAccount(prisma, { balanceCents: 0n });
    const observed: bigint[] = [];

    const credit = () =>
      unitOfWork.runForAccount(account.id, async (tx) => {
        observed.push(tx.account.balance.cents);
        await sleep(150);
        await tx.setBalance(tx.account.balance.add(money(10000n)));
        await tx.appendLedgerEntry(deposit(account.id, 10000n));
        return ok();
      });

    const results = await Promise.all([credit(), credit()]);

    expect(results.every((result) => result.isOk)).toBe(true);
    expect(observed).toEqual([0n, 10000n]);
    const stored = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    expect(stored.balanceCents).toBe(20000n);
    expect(await prisma.ledgerEntry.count({ where: { accountId: account.id } })).toBe(2);
  });

  it('conta inexistente → Unauthenticated', async () => {
    let wasCalled = false;
    const run = (accountId: string) =>
      unitOfWork.runForAccount(accountId, () => {
        wasCalled = true;
        return Promise.resolve(ok());
      });

    expect(await run('0192f0c4-0000-7000-8000-000000000000')).toEqual({
      isOk: false,
      error: { kind: 'Unauthenticated' },
    });
    expect(await run('not-a-uuid')).toEqual({ isOk: false, error: { kind: 'Unauthenticated' } });
    expect(wasCalled).toBe(false);
  });

  it('exceção dentro de work faz rollback e vira PersistenceFailure', async () => {
    const account = await insertAccount(prisma, { balanceCents: 5000n });

    const result = await unitOfWork.runForAccount(account.id, async (tx) => {
      await tx.setBalance(money(1n));
      throw new Error('falha de infraestrutura');
    });

    expect(result).toEqual({ isOk: false, error: { kind: 'PersistenceFailure' } });
    const stored = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    expect(stored.balanceCents).toBe(5000n);
  });

  it('saldo negativo gravado direto no banco é bloqueado pelo CHECK e vira PersistenceFailure', async () => {
    const account = await insertAccount(prisma, { balanceCents: 100n });

    const error = await prisma.account
      .update({ where: { id: account.id }, data: { balanceCents: -1n } })
      .then(() => undefined)
      .catch((caught: unknown) => caught);

    expect(error).toBeDefined();
    expect(mapPrismaError(error)).toEqual({ kind: 'PersistenceFailure' });
    const stored = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    expect(stored.balanceCents).toBe(100n);
  });

  it('e-mail duplicado vira UniqueViolation com o campo', async () => {
    await insertAccount(prisma, { email: 'dup@example.com' });

    const error = await insertAccount(prisma, { email: 'dup@example.com' }).catch(
      (caught: unknown) => caught,
    );

    expect(mapPrismaError(error)).toEqual({ kind: 'UniqueViolation', target: ['email'] });
  });
});
