import type { Redis } from 'ioredis';

import type { PrismaClient } from '../../src/shared/infrastructure/prisma/prisma-client.js';

/** Apaga os dados e as chaves do Redis (rate limit, cache, filas) entre testes. */
export async function resetState(prisma: PrismaClient, redis: Redis): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE ledger_entries, investments, accounts, quote_snapshots CASCADE',
  );
  await redis.flushdb();
}
