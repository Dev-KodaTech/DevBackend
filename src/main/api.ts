import { MercadoBitcoinQuoteProvider } from '../modules/quotes/infrastructure/mercado-bitcoin-quote-provider.js';
import { BullMqNotificationQueue } from '../modules/notifications/infrastructure/bullmq-notification-queue.js';
import { SystemClock } from '../shared/infrastructure/clock/system-clock.js';
import { loadEnv } from '../shared/infrastructure/config/env.js';
import { UuidV7IdGenerator } from '../shared/infrastructure/id/uuid-v7-id-generator.js';
import { createLogger } from '../shared/infrastructure/logger/logger.js';
import { closePrisma, createPrismaClient } from '../shared/infrastructure/prisma/prisma-client.js';
import {
  createRedisConnection,
  redisConnectionOptions,
} from '../shared/infrastructure/redis/redis-connection.js';
import { buildApp } from './build-app.js';

const envResult = loadEnv(process.env);
if (!envResult.isOk) {
  createLogger('fatal').fatal({ issues: envResult.error.issues }, 'Configuração inválida');
  process.exit(1);
}
const env = envResult.value;

const prisma = createPrismaClient(env.databaseUrl);
const redis = createRedisConnection(env.redisUrl);
const notificationQueue = new BullMqNotificationQueue(redisConnectionOptions(env.redisUrl));
const clock = new SystemClock();

const app = buildApp({
  env,
  rateLimit: { global: env.rateLimit.globalPerMinute, auth: env.rateLimit.authPerMinute },
  prisma,
  redis,
  clock,
  idGenerator: new UuidV7IdGenerator(),
  notificationQueue,
  quoteProvider: new MercadoBitcoinQuoteProvider({
    url: env.quoteSourceUrl,
    fetch: globalThis.fetch,
    clock,
  }),
});

let isShuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;
  app.log.info({ signal }, 'Encerrando a API');

  try {
    await app.close();
    await notificationQueue.close();
    await closePrisma(prisma);
    await redis.quit();
    process.exit(0);
  } catch (error) {
    app.log.error({ err: error }, 'Falha no encerramento');
    process.exit(1);
  }
}

process.once('SIGTERM', (signal) => void shutdown(signal));
process.once('SIGINT', (signal) => void shutdown(signal));

try {
  await app.listen({ host: env.host, port: env.port });
} catch (error) {
  app.log.fatal({ err: error }, 'Falha ao iniciar a API');
  process.exit(1);
}
