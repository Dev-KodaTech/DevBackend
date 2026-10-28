import { afterAll, beforeEach, inject } from 'vitest';

import { createPrismaClient } from '../../src/shared/infrastructure/prisma/prisma-client.js';
import { createRedisConnection } from '../../src/shared/infrastructure/redis/redis-connection.js';
import { resetState } from './reset-state.js';

const prisma = createPrismaClient(inject('databaseUrl'));
const redis = createRedisConnection(inject('redisUrl'));

beforeEach(async () => {
  await resetState(prisma, redis);
});

afterAll(async () => {
  await prisma.$disconnect();
  redis.disconnect();
});
