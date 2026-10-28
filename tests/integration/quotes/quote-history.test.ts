import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { RecordQuoteSnapshot } from '../../../src/modules/quotes/application/record-quote-snapshot.js';
import { PrismaQuoteSnapshotRepository } from '../../../src/modules/quotes/infrastructure/prisma-quote-snapshot-repository.js';
import { RedisQuoteCache } from '../../../src/modules/quotes/infrastructure/redis-quote-cache.js';
import { insertAccount, insertQuoteSnapshot } from '../../support/db-fixtures.js';
import { FakeClock } from '../../support/fakes/fake-clock.js';
import { SequentialIdGenerator } from '../../support/fakes/sequential-id-generator.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

const NOW = new Date('2026-10-27T13:05:00.000Z');
const SLOT_MS = 10 * 60_000;
/** Primeiro slot dentro das últimas 24 h (`slotAt > now − 24h`). */
const FIRST_SLOT_IN_WINDOW = new Date('2026-10-26T13:10:00.000Z');

type HistoryBody = { points: { slotAt: string; buyPrice: string; sellPrice: string }[] };

describe('GET /v1/quotes/history', () => {
  const clock = new FakeClock(NOW);
  let testApp: TestApp;
  let accessToken: string;

  const getHistory = (token: string | null = accessToken) =>
    testApp.app.inject({
      method: 'GET',
      url: '/v1/quotes/history',
      headers: token === null ? {} : { authorization: `Bearer ${token}` },
    });

  /** Grava snapshots a cada 10 min, do slot de `NOW` para trás, pulando os índices em `skip`. */
  const seedSnapshots = async (count: number, skip: ReadonlySet<number> = new Set()) => {
    const lastSlot = Math.floor(NOW.getTime() / SLOT_MS) * SLOT_MS;
    for (let index = 0; index < count; index += 1) {
      if (skip.has(index)) continue;
      const cents = 43000000n + BigInt(index) * 100n;
      await insertQuoteSnapshot(testApp.prisma, {
        slotAt: new Date(lastSlot - index * SLOT_MS),
        buyPriceCents: cents,
        sellPriceCents: cents + 1n,
      });
    }
  };

  beforeAll(async () => {
    testApp = createTestApp({ clock });
    await testApp.app.ready();
  });

  beforeEach(async () => {
    clock.set(NOW);
    testApp.quotes.reset();
    const account = await insertAccount(testApp.prisma);
    accessToken = testApp.app.jwt.sign({ sub: account.id });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: 150 snapshots em 25 h → no máximo 144 pontos alinhados, ascendentes, em string', async () => {
    await seedSnapshots(150);

    const response = await getHistory();

    expect(response.statusCode).toBe(200);
    const { points } = response.json<HistoryBody>();
    expect(points).toHaveLength(144);
    expect(points[0]?.slotAt).toBe(FIRST_SLOT_IN_WINDOW.toISOString());
    expect(points.at(-1)?.slotAt).toBe('2026-10-27T13:00:00.000Z');
    for (const [index, point] of points.entries()) {
      const slotAt = new Date(point.slotAt);
      expect(slotAt.getTime() % SLOT_MS).toBe(0);
      expect(slotAt.getTime()).toBe(FIRST_SLOT_IN_WINDOW.getTime() + index * SLOT_MS);
      expect(point.buyPrice).toMatch(/^\d+\.\d{2}$/);
      expect(point.sellPrice).toMatch(/^\d+\.\d{2}$/);
    }
    expect(points.at(-1)).toEqual({
      slotAt: '2026-10-27T13:00:00.000Z',
      buyPrice: '430000.00',
      sellPrice: '430000.01',
    });
  });

  it('cenário 2: slots faltando são omitidos, não interpolados', async () => {
    await seedSnapshots(6, new Set([1, 2, 4]));

    const { points } = (await getHistory()).json<HistoryBody>();

    expect(points.map((point) => point.slotAt)).toEqual([
      '2026-10-27T12:10:00.000Z',
      '2026-10-27T12:30:00.000Z',
      '2026-10-27T13:00:00.000Z',
    ]);
  });

  it('sem snapshots → points: []', async () => {
    const response = await getHistory();

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ points: [] });
  });

  it('o cache quote:history:24h é invalidado quando um novo snapshot é gravado', async () => {
    await seedSnapshots(1);
    expect((await getHistory()).json<HistoryBody>().points).toHaveLength(1);
    expect(await testApp.redis.exists('quote:history:24h')).toBe(1);

    // Linha inserida por fora do caso de uso: o cache continua servindo a versão antiga.
    await insertQuoteSnapshot(testApp.prisma, {
      slotAt: new Date('2026-10-27T12:50:00.000Z'),
      buyPriceCents: 42000000n,
      sellPriceCents: 42000100n,
    });
    expect((await getHistory()).json<HistoryBody>().points).toHaveLength(1);

    clock.set('2026-10-27T13:10:00.500Z');
    const recordSnapshot = new RecordQuoteSnapshot(
      testApp.quotes,
      new PrismaQuoteSnapshotRepository(testApp.prisma, new SequentialIdGenerator(), clock),
      new RedisQuoteCache(testApp.redis),
    );
    expect((await recordSnapshot.execute(new Date('2026-10-27T13:10:00.000Z'))).isOk).toBe(true);
    expect(await testApp.redis.exists('quote:history:24h')).toBe(0);

    const { points } = (await getHistory()).json<HistoryBody>();
    expect(points.map((point) => point.slotAt)).toEqual([
      '2026-10-27T12:50:00.000Z',
      '2026-10-27T13:00:00.000Z',
      '2026-10-27T13:10:00.000Z',
    ]);
  });

  it('sem token → 401 unauthenticated', async () => {
    const response = await getHistory(null);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
    });
  });
});
