import type { FastifyInstance } from 'fastify';
import { inject } from 'vitest';

import { buildApp } from '../../src/main/build-app.js';
import type { Clock } from '../../src/shared/application/clock.js';
import { SystemClock } from '../../src/shared/infrastructure/clock/system-clock.js';
import type { Env } from '../../src/shared/infrastructure/config/env.js';
import {
  createPrismaClient,
  type PrismaClient,
} from '../../src/shared/infrastructure/prisma/prisma-client.js';
import {
  createRedisConnection,
  type Redis,
} from '../../src/shared/infrastructure/redis/redis-connection.js';
import { FakeQuoteProvider } from './fakes/fake-quote-provider.js';
import { SequentialIdGenerator } from './fakes/sequential-id-generator.js';
import { SpyNotificationQueue } from './fakes/spy-notification-queue.js';
import { resetState } from './reset-state.js';

export const TEST_JWT_SECRET = 'test-secret-with-at-least-32-characters!!';

export type TestAppOverrides = {
  clock?: Clock;
  rateLimit?: { global: number; auth: number };
  trustProxy?: Env['trustProxy'];
};

export type TestApp = {
  /** Ainda não está `ready()`: os testes podem registrar rotas auxiliares. */
  app: FastifyInstance;
  prisma: PrismaClient;
  redis: Redis;
  clock: Clock;
  idGenerator: SequentialIdGenerator;
  notifications: SpyNotificationQueue;
  quotes: FakeQuoteProvider;
  resetState(): Promise<void>;
  close(): Promise<void>;
};

export function testEnv(databaseUrl: string, redisUrl: string): Env {
  return {
    nodeEnv: 'test',
    host: '127.0.0.1',
    port: 0,
    logLevel: 'silent',
    databaseUrl,
    redisUrl,
    jwt: { secret: TEST_JWT_SECRET, expiresInSeconds: 3600 },
    corsOrigins: [],
    trustProxy: undefined,
    rateLimit: { globalPerMinute: 10_000, authPerMinute: 10_000 },
    quoteSourceUrl: 'http://quote-source.invalid/ticker',
    email: {
      provider: 'smtp',
      from: 'Bitcoin Investimentos <no-reply@example.com>',
      smtp: { host: 'localhost', port: 1025 },
      brevoApiKey: undefined,
    },
  };
}

/**
 * Monta a API com PostgreSQL e Redis reais (Testcontainers) e fakes para fila, ids, relógio e
 * fonte de cotação.
 */
export function createTestApp(overrides: TestAppOverrides = {}): TestApp {
  const env = {
    ...testEnv(inject('databaseUrl'), inject('redisUrl')),
    trustProxy: overrides.trustProxy,
  };
  const prisma = createPrismaClient(env.databaseUrl);
  const redis = createRedisConnection(env.redisUrl);
  const clock = overrides.clock ?? new SystemClock();
  const idGenerator = new SequentialIdGenerator();
  const notifications = new SpyNotificationQueue();
  const quotes = new FakeQuoteProvider(clock);

  const app = buildApp({
    env,
    rateLimit: overrides.rateLimit ?? { global: 10_000, auth: 10_000 },
    prisma,
    redis,
    clock,
    idGenerator,
    notificationQueue: notifications,
    quoteProvider: quotes,
  });

  return {
    app,
    prisma,
    redis,
    clock,
    idGenerator,
    notifications,
    quotes,
    resetState: () => resetState(prisma, redis),
    close: async () => {
      await app.close();
      await prisma.$disconnect();
      redis.disconnect();
    },
  };
}
