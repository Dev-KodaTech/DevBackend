import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '../../src/shared/infrastructure/prisma/prisma-client.js';

type AccountFixture = {
  id?: string;
  name?: string;
  email?: string;
  passwordHash?: string;
  balanceCents?: bigint;
  createdAt?: Date;
};

export async function insertAccount(prisma: PrismaClient, input: AccountFixture = {}) {
  const createdAt = input.createdAt ?? new Date('2026-10-01T12:00:00.000Z');
  return prisma.account.create({
    data: {
      id: input.id ?? randomUUID(),
      name: input.name ?? 'Ana Souza',
      email: input.email ?? `ana-${randomUUID()}@example.com`,
      passwordHash: input.passwordHash ?? 'not-a-real-hash',
      balanceCents: input.balanceCents ?? 0n,
      createdAt,
      updatedAt: createdAt,
    },
  });
}

type InvestmentFixture = {
  accountId: string;
  id?: string;
  fifoSequence: bigint;
  purchasedAt: Date;
  investedCents: bigint;
  purchasePriceCents: bigint;
  sats: bigint;
  status?: 'ACTIVE' | 'CLOSED';
  origin?: 'PURCHASE' | 'REINVESTMENT';
  sourceInvestmentId?: string;
  closedAt?: Date;
  createdAt?: Date;
};

export async function insertInvestment(prisma: PrismaClient, input: InvestmentFixture) {
  const status = input.status ?? 'ACTIVE';
  return prisma.investment.create({
    data: {
      id: input.id ?? randomUUID(),
      accountId: input.accountId,
      fifoSequence: input.fifoSequence,
      purchasedAt: input.purchasedAt,
      investedCents: input.investedCents,
      purchasePriceCents: input.purchasePriceCents,
      sats: input.sats,
      status,
      origin: input.origin ?? 'PURCHASE',
      sourceInvestmentId: input.sourceInvestmentId ?? null,
      closedAt: status === 'CLOSED' ? (input.closedAt ?? input.purchasedAt) : null,
      createdAt: input.createdAt ?? input.purchasedAt,
    },
  });
}

type LedgerEntryFixture = {
  accountId: string;
  id?: string;
  operationId?: string;
  type: 'DEPOSIT' | 'PURCHASE' | 'REDEMPTION' | 'REINVESTMENT';
  amountCents: bigint;
  sats?: bigint;
  priceCents?: bigint;
  investmentId?: string;
  occurredAt: Date;
};

export async function insertLedgerEntry(prisma: PrismaClient, input: LedgerEntryFixture) {
  return prisma.ledgerEntry.create({
    data: {
      id: input.id ?? randomUUID(),
      accountId: input.accountId,
      operationId: input.operationId ?? randomUUID(),
      type: input.type,
      amountCents: input.amountCents,
      sats: input.sats ?? null,
      priceCents: input.priceCents ?? null,
      investmentId: input.investmentId ?? null,
      occurredAt: input.occurredAt,
    },
  });
}

type QuoteSnapshotFixture = {
  id?: string;
  slotAt: Date;
  buyPriceCents: bigint;
  sellPriceCents: bigint;
  quotedAt?: Date;
  createdAt?: Date;
};

export async function insertQuoteSnapshot(prisma: PrismaClient, input: QuoteSnapshotFixture) {
  return prisma.quoteSnapshot.create({
    data: {
      id: input.id ?? randomUUID(),
      slotAt: input.slotAt,
      buyPriceCents: input.buyPriceCents,
      sellPriceCents: input.sellPriceCents,
      quotedAt: input.quotedAt ?? input.slotAt,
      createdAt: input.createdAt ?? input.slotAt,
    },
  });
}
