import fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { insertAccount } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

type Operation = {
  kind: 'deposit' | 'purchase' | 'redemption';
  /** Em centavos. */
  amountCents: number;
  /** Preço de compra (`buyPrice`) em centavos por BTC; a venda (`sellPrice`) fica 0,1% acima. */
  buyPriceCents: number;
};

const URLS = {
  deposit: '/v1/deposits',
  purchase: '/v1/purchases',
  redemption: '/v1/redemptions',
} as const;

const toDecimal = (cents: number) =>
  `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;

const operation: fc.Arbitrary<Operation> = fc.record({
  kind: fc.constantFrom('deposit', 'purchase', 'redemption'),
  amountCents: fc.integer({ min: 1, max: 200_000 }),
  buyPriceCents: fc.integer({ min: 10_000_000, max: 90_000_000 }),
});

/**
 * SC-002, SC-003: depois de qualquer sequência de depósitos, compras e resgates via API (com a
 * cotação variando), o saldo bate com o ledger ao centavo e os sats ativos ao satoshi.
 */
describe('invariantes financeiros', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('balance = Σ DEPOSIT − Σ PURCHASE + Σ REDEMPTION e Σ sats ativos = Σ sats PURCHASE − Σ sats REDEMPTION', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(operation, { minLength: 1, maxLength: 25 }), async (operations) => {
        await testApp.resetState();
        testApp.quotes.reset();
        const account = await insertAccount(testApp.prisma, { email: 'ana@example.com' });
        const token = testApp.app.jwt.sign({ sub: account.id });

        for (const { kind, amountCents, buyPriceCents } of operations) {
          const sellPriceCents = buyPriceCents + Math.ceil(buyPriceCents / 1000);
          testApp.quotes.quote = {
            buyPriceCents: BigInt(buyPriceCents),
            sellPriceCents: BigInt(sellPriceCents),
          };
          // Sem cache, cada operação usa a cotação recém-definida.
          await testApp.redis.del('quote:current');

          const response = await testApp.app.inject({
            method: 'POST',
            url: URLS[kind],
            headers: { authorization: `Bearer ${token}` },
            payload: { amount: toDecimal(amountCents) },
          });
          // Recusas (saldo insuficiente, resgate acima do disponível, < 1 sat) são válidas.
          expect([201, 400, 422]).toContain(response.statusCode);
        }

        const { balanceCents } = await testApp.prisma.account.findUniqueOrThrow({
          where: { id: account.id },
        });
        const entries = await testApp.prisma.ledgerEntry.findMany({
          where: { accountId: account.id },
        });
        const sumOf = (type: string, pick: (entry: (typeof entries)[number]) => bigint) =>
          entries
            .filter((entry) => entry.type === type)
            .reduce((sum, entry) => sum + pick(entry), 0n);
        const amount = (entry: (typeof entries)[number]) => entry.amountCents;
        const sats = (entry: (typeof entries)[number]) => entry.sats ?? 0n;

        expect(balanceCents).toBe(
          sumOf('DEPOSIT', amount) - sumOf('PURCHASE', amount) + sumOf('REDEMPTION', amount),
        );

        const active = await testApp.prisma.investment.aggregate({
          where: { accountId: account.id, status: 'ACTIVE' },
          _sum: { sats: true },
        });
        expect(active._sum.sats ?? 0n).toBe(sumOf('PURCHASE', sats) - sumOf('REDEMPTION', sats));
      }),
      { numRuns: 30 },
    );
  }, 120_000);
});
