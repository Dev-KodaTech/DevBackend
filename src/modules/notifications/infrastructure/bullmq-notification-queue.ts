import { Queue, type ConnectionOptions } from 'bullmq';

import { unexpected, type Unexpected } from '../../../shared/application/app-error.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { NotificationJob, NotificationQueue } from '../application/notification-queue.js';

export const NOTIFICATIONS_QUEUE = 'notifications';

export class BullMqNotificationQueue implements NotificationQueue {
  private readonly queue: Queue;

  constructor(connection: ConnectionOptions) {
    this.queue = new Queue(NOTIFICATIONS_QUEUE, { connection });
  }

  async enqueue(job: NotificationJob): Promise<Result<void, Unexpected>> {
    try {
      await this.queue.add(job.name, job.data, {
        // O BullMQ rejeita `:` em ids customizados.
        jobId: `${job.name}-${job.data.operationId}`,
        attempts: 8,
        backoff: { type: 'exponential', delay: 30_000 },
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
