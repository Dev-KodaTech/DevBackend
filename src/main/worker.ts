import { Queue } from 'bullmq';

import type { EmailSender } from '../modules/notifications/application/email-sender.js';
import { SendNotificationEmail } from '../modules/notifications/application/send-notification-email.js';
import { BrevoEmailSender } from '../modules/notifications/infrastructure/brevo-email-sender.js';
import { createNotificationWorker } from '../modules/notifications/infrastructure/bullmq-notification-worker.js';
import { SmtpEmailSender } from '../modules/notifications/infrastructure/smtp-email-sender.js';
import { PurgeOldQuotes } from '../modules/quotes/application/purge-old-quotes.js';
import { RecordQuoteSnapshot } from '../modules/quotes/application/record-quote-snapshot.js';
import {
  createQuoteWorker,
  QUOTES_QUEUE,
  registerQuoteSchedulers,
} from '../modules/quotes/infrastructure/bullmq-quote-jobs.js';
import { MercadoBitcoinQuoteProvider } from '../modules/quotes/infrastructure/mercado-bitcoin-quote-provider.js';
import { PrismaQuoteSnapshotRepository } from '../modules/quotes/infrastructure/prisma-quote-snapshot-repository.js';
import { RedisQuoteCache } from '../modules/quotes/infrastructure/redis-quote-cache.js';
import { SystemClock } from '../shared/infrastructure/clock/system-clock.js';
import { loadEnv, type Env } from '../shared/infrastructure/config/env.js';
import { UuidV7IdGenerator } from '../shared/infrastructure/id/uuid-v7-id-generator.js';
import { createLogger } from '../shared/infrastructure/logger/logger.js';
import { closePrisma, createPrismaClient } from '../shared/infrastructure/prisma/prisma-client.js';
import {
  createRedisConnection,
  redisConnectionOptions,
} from '../shared/infrastructure/redis/redis-connection.js';
import { HEARTBEAT_INTERVAL_MS, HEARTBEAT_PATH, writeHeartbeat } from './worker-heartbeat.js';

const envResult = loadEnv(process.env);
if (!envResult.isOk) {
  createLogger('fatal').fatal({ issues: envResult.error.issues }, 'Configuração inválida');
  process.exit(1);
}
const env = envResult.value;
const logger = createLogger(env.logLevel);

function createEmailSender(email: Env['email']): EmailSender {
  if (email.provider === 'brevo') {
    // `loadEnv` já exige BREVO_API_KEY quando EMAIL_PROVIDER=brevo.
    return new BrevoEmailSender({ apiKey: email.brevoApiKey ?? '', from: email.from, fetch });
  }
  return new SmtpEmailSender({ host: email.smtp.host, port: email.smtp.port, from: email.from });
}

const connection = redisConnectionOptions(env.redisUrl);
const emailSender = createEmailSender(env.email);
const notificationWorker = createNotificationWorker({
  connection,
  sendNotificationEmail: new SendNotificationEmail(emailSender),
  logger,
});

const prisma = createPrismaClient(env.databaseUrl);
const redis = createRedisConnection(env.redisUrl);
const clock = new SystemClock();
const quoteSnapshots = new PrismaQuoteSnapshotRepository(prisma, new UuidV7IdGenerator(), clock);
const quotesQueue = new Queue(QUOTES_QUEUE, { connection });
await registerQuoteSchedulers(quotesQueue);
const quoteWorker = createQuoteWorker({
  connection,
  recordQuoteSnapshot: new RecordQuoteSnapshot(
    new MercadoBitcoinQuoteProvider({ url: env.quoteSourceUrl, fetch: globalThis.fetch, clock }),
    quoteSnapshots,
    new RedisQuoteCache(redis),
  ),
  purgeOldQuotes: new PurgeOldQuotes(quoteSnapshots, clock, logger),
  logger,
});

const beat = () =>
  writeHeartbeat(HEARTBEAT_PATH).catch((error: unknown) => {
    logger.warn({ err: error }, 'Falha ao gravar o heartbeat');
  });
await beat();
const heartbeat = setInterval(() => void beat(), HEARTBEAT_INTERVAL_MS);

logger.info({ emailProvider: env.email.provider }, 'Worker iniciado');

let isShuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info({ signal }, 'Encerrando o worker');
  clearInterval(heartbeat);

  try {
    // Termina os jobs em andamento antes de fechar as conexões.
    await Promise.all([notificationWorker.close(), quoteWorker.close()]);
    await quotesQueue.close();
    if (emailSender instanceof SmtpEmailSender) emailSender.close();
    await closePrisma(prisma);
    await redis.quit();
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, 'Falha no encerramento');
    process.exit(1);
  }
}

process.once('SIGTERM', (signal) => void shutdown(signal));
process.once('SIGINT', (signal) => void shutdown(signal));
