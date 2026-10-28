import type {
  NotificationJob,
  NotificationQueue,
} from '../../../src/modules/notifications/application/notification-queue.js';
import { unexpected, type Unexpected } from '../../../src/shared/application/app-error.js';
import { err, ok, type Result } from '../../../src/shared/domain/result.js';

/** Registra os jobs enfileirados; `shouldFail = true` simula falha da fila. */
export class SpyNotificationQueue implements NotificationQueue {
  readonly jobs: NotificationJob[] = [];
  shouldFail = false;

  enqueue(job: NotificationJob): Promise<Result<void, Unexpected>> {
    if (this.shouldFail) return Promise.resolve(err(unexpected(new Error('fila indisponível'))));
    this.jobs.push(job);
    return Promise.resolve(ok());
  }

  clear(): void {
    this.jobs.length = 0;
    this.shouldFail = false;
  }
}
