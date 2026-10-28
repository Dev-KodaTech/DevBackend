import { Worker, type ConnectionOptions, type Job } from 'bullmq';
import type { Logger } from 'pino';

import type { NotificationJob, NotificationJobName } from '../application/notification-queue.js';
import type { SendNotificationEmail } from '../application/send-notification-email.js';
import { NOTIFICATIONS_QUEUE } from './bullmq-notification-queue.js';

const JOB_NAMES: ReadonlySet<string> = new Set<NotificationJobName>([
  'deposit-confirmation',
  'purchase-confirmation',
  'redemption-confirmation',
]);

export type NotificationWorkerDependencies = {
  connection: ConnectionOptions;
  sendNotificationEmail: SendNotificationEmail;
  logger: Logger;
};

/** Os payloads vêm da própria API (`BullMqNotificationQueue`); só o nome do job é conferido. */
function toNotificationJob(job: Job): NotificationJob | null {
  const data: unknown = job.data;
  return JOB_NAMES.has(job.name) ? ({ name: job.name, data } as NotificationJob) : null;
}

function requestIdOf(job: Job | undefined): unknown {
  return (job?.data as { requestId?: unknown } | undefined)?.requestId;
}

/** Consome a fila `notifications`; `err` do caso de uso vira exceção para o BullMQ refazer. */
export function createNotificationWorker(deps: NotificationWorkerDependencies): Worker {
  const worker = new Worker(
    NOTIFICATIONS_QUEUE,
    async (job) => {
      const log = deps.logger.child({ requestId: requestIdOf(job), jobId: job.id });
      const notification = toNotificationJob(job);
      if (notification === null) throw new Error(`Job desconhecido: ${job.name}`);

      const result = await deps.sendNotificationEmail.execute(notification);
      if (!result.isOk) {
        log.warn(
          { err: result.error.cause, attempt: job.attemptsMade + 1 },
          'Falha ao enviar e-mail',
        );
        throw result.error.cause instanceof Error
          ? result.error.cause
          : new Error('Falha ao enviar e-mail');
      }
      log.info({ job: job.name }, 'E-mail enviado');
    },
    { connection: deps.connection },
  );

  worker.on('failed', (job, error) => {
    if (job === undefined || job.attemptsMade < (job.opts.attempts ?? 1)) return;
    deps.logger
      .child({ requestId: requestIdOf(job), jobId: job.id })
      .error(
        { err: error, job: job.name, attempts: job.attemptsMade },
        'E-mail descartado após a última tentativa',
      );
  });
  worker.on('error', (error) => {
    deps.logger.error({ err: error }, 'Erro no worker de notificações');
  });

  return worker;
}
