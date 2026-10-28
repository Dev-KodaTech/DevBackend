import { Queue, type Worker } from 'bullmq';
import { afterAll, afterEach, beforeEach, describe, expect, inject, it } from 'vitest';

import { PurgeOldQuotes } from '../../../src/modules/quotes/application/purge-old-quotes.js';
import type { QuoteSnapshotRepository } from '../../../src/modules/quotes/application/quote-snapshot-repository.js';
import { RecordQuoteSnapshot } from '../../../src/modules/quotes/application/record-quote-snapshot.js';
import {
  createQuoteWorker,
  QUOTES_QUEUE,
  registerQuoteSchedulers,
} from '../../../src/modules/quotes/infrastructure/bullmq-quote-jobs.js';
import { floorToSlot } from '../../../src/modules/quotes/domain/quote-slot.js';
import { PrismaQuoteSnapshotRepository } from '../../../src/modules/quotes/infrastructure/prisma-quote-snapshot-repository.js';
import { RedisQuoteCache } from '../../../src/modules/quotes/infrastructure/redis-quote-cache.js';
import { persistenceFailure } from '../../../src/shared/application/app-error.js';
import { err } from '../../../src/shared/domain/result.js';
import { SystemClock } from '../../../src/shared/infrastructure/clock/system-clock.js';
import { createLogger } from '../../../src/shared/infrastructure/logger/logger.js';
import { createPrismaClient } from '../../../src/shared/infrastructure/prisma/prisma-client.js';
import {
  createRedisConnection,
  redisConnectionOptions,
} from '../../../src/shared/infrastructure/redis/redis-connection.js';
import { insertQuoteSnapshot } from '../../support/db-fixtures.js';
import { FakeQuoteProvider } from '../../support/fakes/fake-quote-provider.js';
import { SequentialIdGenerator } from '../../support/fakes/sequential-id-generator.js';

const DAY_MS = 24 * 60 * 60_000;
/** Slot alinhado (CHECK do banco) de `days` dias atrás. */
const daysAgo = (days: number) => floorToSlot(new Date(Date.now() - days * DAY_MS));

/** Espera `condition` ficar verdadeira (sem sleeps fixos). */
async function waitFor(condition: () => boolean | Promise<boolean>, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (!(await condition())) {
    if (Date.now() > deadline) throw new Error('condição não atingida a tempo');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe('jobs agendados de cotação', () => {
  const connection = redisConnectionOptions(inject('redisUrl'));
  const prisma = createPrismaClient(inject('databaseUrl'));
  const redis = createRedisConnection(inject('redisUrl'));
  const clock = new SystemClock();
  let queue: Queue;
  let provider: FakeQuoteProvider;
  let repository: QuoteSnapshotRepository;
  let worker: Worker | undefined;

  const startWorker = (purgeRepository: QuoteSnapshotRepository = repository) => {
    worker = createQuoteWorker({
      connection,
      recordQuoteSnapshot: new RecordQuoteSnapshot(
        provider,
        repository,
        new RedisQuoteCache(redis),
      ),
      purgeOldQuotes: new PurgeOldQuotes(purgeRepository, clock, createLogger('silent')),
      logger: createLogger('silent'),
    });
    return worker;
  };

  beforeEach(() => {
    queue = new Queue(QUOTES_QUEUE, { connection });
    provider = new FakeQuoteProvider(clock);
    repository = new PrismaQuoteSnapshotRepository(prisma, new SequentialIdGenerator(), clock);
    worker = undefined;
  });

  afterEach(async () => {
    await worker?.close();
    await queue.close();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    redis.disconnect();
  });

  it('cria quote-snapshot (*/10, UTC) e quote-purge (03:15, America/Sao_Paulo) na fila quotes', async () => {
    await registerQuoteSchedulers(queue);

    const snapshot = await queue.getJobScheduler('quote-snapshot');
    const purge = await queue.getJobScheduler('quote-purge');
    expect(snapshot).toMatchObject({
      name: 'record-quote-snapshot',
      pattern: '*/10 * * * *',
      tz: 'UTC',
    });
    expect(snapshot?.template?.opts).toMatchObject({
      attempts: 3,
      backoff: { type: 'fixed', delay: 20_000 },
    });
    expect(purge).toMatchObject({
      name: 'purge-old-quotes',
      pattern: '15 3 * * *',
      tz: 'America/Sao_Paulo',
    });
    expect(purge?.template?.opts).toMatchObject({
      attempts: 5,
      backoff: { type: 'exponential', delay: 60_000 },
    });
    // O próximo snapshot cai em um minuto múltiplo de 10 (UTC).
    expect((snapshot?.next ?? 1) % (10 * 60_000)).toBe(0);
  });

  it('chamar duas vezes (duas réplicas) não duplica os schedulers nem os próximos jobs', async () => {
    const otherReplica = new Queue(QUOTES_QUEUE, { connection });
    await registerQuoteSchedulers(queue);
    await registerQuoteSchedulers(otherReplica);
    await otherReplica.close();

    expect(await queue.getJobSchedulersCount()).toBe(2);
    const delayed = await queue.getJobs(['delayed', 'waiting']);
    expect(delayed.map((job) => job.name).sort()).toEqual([
      'purge-old-quotes',
      'record-quote-snapshot',
    ]);
  });

  it('processar record-quote-snapshot grava uma linha no slot do instante agendado', async () => {
    startWorker();
    const scheduledAt = Date.parse('2026-10-27T13:20:00.000Z');

    await queue.add('record-quote-snapshot', {}, { prevMillis: scheduledAt });

    await waitFor(async () => (await prisma.quoteSnapshot.count()) === 1);
    const row = await prisma.quoteSnapshot.findFirstOrThrow();
    expect(row).toMatchObject({
      slotAt: new Date(scheduledAt),
      buyPriceCents: 43286800n,
      sellPriceCents: 43286900n,
    });
    expect(await redis.exists('quote:current')).toBe(1);
  });

  it('processar purge-old-quotes remove snapshots com mais de 90 dias (US10 cenário 3)', async () => {
    await insertQuoteSnapshot(prisma, {
      slotAt: daysAgo(91),
      buyPriceCents: 100n,
      sellPriceCents: 101n,
    });
    await insertQuoteSnapshot(prisma, {
      slotAt: daysAgo(89),
      buyPriceCents: 100n,
      sellPriceCents: 101n,
    });
    startWorker();

    await queue.add('purge-old-quotes', {});

    await waitFor(async () => (await prisma.quoteSnapshot.count()) === 1);
    const remaining = await prisma.quoteSnapshot.findFirstOrThrow();
    expect(remaining.slotAt.getTime()).toBeGreaterThan(Date.now() - 90 * DAY_MS);
  });

  it('purge-old-quotes que falha na 1ª tentativa conclui na nova tentativa', async () => {
    await insertQuoteSnapshot(prisma, {
      slotAt: daysAgo(91),
      buyPriceCents: 100n,
      sellPriceCents: 101n,
    });
    let attempts = 0;
    const flaky: QuoteSnapshotRepository = {
      insertIgnoringDuplicate: (snapshot) => repository.insertIgnoringDuplicate(snapshot),
      listSince: (instant) => repository.listSince(instant),
      deleteOlderThan: (cutoff) => {
        attempts += 1;
        return attempts === 1
          ? Promise.resolve(err(persistenceFailure()))
          : repository.deleteOlderThan(cutoff);
      },
    };
    startWorker(flaky);

    await queue.add('purge-old-quotes', {}, { attempts: 5, backoff: { type: 'fixed', delay: 10 } });

    await waitFor(async () => (await queue.getCompletedCount()) === 1);
    expect(attempts).toBe(2);
    expect(await prisma.quoteSnapshot.count()).toBe(0);
  });
});
