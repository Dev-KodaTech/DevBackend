import type { EmailSender } from '../modules/notifications/application/email-sender.js';
import { SendNotificationEmail } from '../modules/notifications/application/send-notification-email.js';
import { BrevoEmailSender } from '../modules/notifications/infrastructure/brevo-email-sender.js';
import { createNotificationWorker } from '../modules/notifications/infrastructure/bullmq-notification-worker.js';
import { SmtpEmailSender } from '../modules/notifications/infrastructure/smtp-email-sender.js';
import { loadEnv, type Env } from '../shared/infrastructure/config/env.js';
import { createLogger } from '../shared/infrastructure/logger/logger.js';
import { redisConnectionOptions } from '../shared/infrastructure/redis/redis-connection.js';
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

const emailSender = createEmailSender(env.email);
const notificationWorker = createNotificationWorker({
  connection: redisConnectionOptions(env.redisUrl),
  sendNotificationEmail: new SendNotificationEmail(emailSender),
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
    await notificationWorker.close();
    if (emailSender instanceof SmtpEmailSender) emailSender.close();
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, 'Falha no encerramento');
    process.exit(1);
  }
}

process.once('SIGTERM', (signal) => void shutdown(signal));
process.once('SIGINT', (signal) => void shutdown(signal));
