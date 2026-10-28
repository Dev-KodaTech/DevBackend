import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount, insertLedgerEntry } from '../../support/db-fixtures.js';
import { FakeClock } from '../../support/fakes/fake-clock.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

/** 2026-10-27 10:00 em São Paulo. */
const NOW = '2026-10-27T13:00:00.000Z';
const PRICE_CENTS = 50_000_000n;

type VolumeBody = { date: string; btcBought: string; btcSold: string };

describe('GET /v1/volume/daily', () => {
  let testApp: TestApp;
  let clock: FakeClock;
  let accessToken: string;

  const getVolume = (token: string | null = accessToken) =>
    testApp.app.inject({
      method: 'GET',
      url: '/v1/volume/daily',
      headers: token === null ? {} : { authorization: `Bearer ${token}` },
    });

  const trade = async (
    type: 'PURCHASE' | 'REDEMPTION' | 'REINVESTMENT',
    sats: bigint,
    occurredAt: string,
  ) => {
    const account = await insertAccount(testApp.prisma);
    return insertLedgerEntry(testApp.prisma, {
      accountId: account.id,
      type,
      amountCents: (sats * PRICE_CENTS) / 100_000_000n,
      sats,
      priceCents: PRICE_CENTS,
      ...(type === 'REDEMPTION' ? {} : { investmentId: crypto.randomUUID() }),
      occurredAt: new Date(occurredAt),
    });
  };

  beforeAll(async () => {
    clock = new FakeClock(NOW);
    testApp = createTestApp({ clock });
    await testApp.app.ready();
  });

  beforeEach(async () => {
    clock.set(NOW);
    const account = await insertAccount(testApp.prisma);
    accessToken = testApp.app.jwt.sign({ sub: account.id });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: soma compras e resgates de hoje de todas as contas', async () => {
    await trade('PURCHASE', 100_000n, '2026-10-27T03:00:00.000Z');
    await trade('PURCHASE', 200_000n, '2026-10-27T12:00:00.000Z');
    await trade('REDEMPTION', 50_000n, '2026-10-27T12:30:00.000Z');
    // Reinvestimento não conta.
    await trade('REINVESTMENT', 70_000n, '2026-10-27T12:30:00.000Z');
    // 2026-10-26 23:30 em São Paulo (02:30Z de hoje) é ontem.
    await trade('PURCHASE', 400_000n, '2026-10-27T02:30:00.000Z');
    // 2026-10-28 00:00 em São Paulo é amanhã.
    await trade('REDEMPTION', 800_000n, '2026-10-28T03:00:00.000Z');

    const response = await getVolume();

    expect(response.statusCode).toBe(200);
    expect(response.json<VolumeBody>()).toEqual({
      date: '2026-10-27',
      btcBought: '0.00300000',
      btcSold: '0.00050000',
    });
  });

  it('cenário 2: nada hoje → zeros', async () => {
    await trade('PURCHASE', 100_000n, '2026-10-26T12:00:00.000Z');

    const response = await getVolume();

    expect(response.statusCode).toBe(200);
    expect(response.json<VolumeBody>()).toEqual({
      date: '2026-10-27',
      btcBought: '0.00000000',
      btcSold: '0.00000000',
    });
  });

  it('cenário 3: a resposta só tem date, btcBought e btcSold', async () => {
    await trade('PURCHASE', 100_000n, '2026-10-27T12:00:00.000Z');

    const response = await getVolume();

    expect(Object.keys(response.json<VolumeBody>()).sort()).toEqual([
      'btcBought',
      'btcSold',
      'date',
    ]);
  });

  it('sem token → 401 unauthenticated', async () => {
    const response = await getVolume(null);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
    });
  });
});
