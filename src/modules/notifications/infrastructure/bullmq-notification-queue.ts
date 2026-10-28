import { Queue, type ConnectionOptions } from 'bullmq';

import { unexpected, type Unexpected } from '../../../shared/application/app-error.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { NotificationJob, NotificationQueue } from '../application/notification-queue.js';

export const NOTIFICATIONS_QUEUE = 'notifications';

export type NotificationQueueOptions = {
  /** Atraso base do backoff exponencial; reduzido nos testes. */
  backoffDelayMs?: number;
};

export class BullMqNotificationQueue implements NotificationQueue {
  private readonly queue: Queue;
  private readonly backoffDelayMs: number;

  constructor(connection: ConnectionOptions, options: NotificationQueueOptions = {}) {
    this.queue = new Queue(NOTIFICATIONS_QUEUE, { connection });
    this.backoffDelayMs = options.backoffDelayMs ?? 30_000;
  }

  async enqueue(job: NotificationJob): Promise<Result<void, Unexpected>> {
    try {
      await this.queue.add(job.name, job.data, {
        // O BullMQ rejeita `:` em ids customizados.
        jobId: `${job.name}-${job.data.operationId}`,
        attempts: 8,
        backoff: { type: 'exponential', delay: this.backoffDelayMs },
        removeOnComplete: 1000,
        removeOnFail: false,
      });
      return ok();
    } catch (error) {
      return err(unexpected(error));
    }
  }

  async close(): Promise<void> {
    await this.queue.close();
  }
}
