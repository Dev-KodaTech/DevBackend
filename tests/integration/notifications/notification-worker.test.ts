import { Queue, type Worker } from 'bullmq';
import { afterEach, beforeEach, describe, expect, inject, it } from 'vitest';

import type { NotificationJob } from '../../../src/modules/notifications/application/notification-queue.js';
import { SendNotificationEmail } from '../../../src/modules/notifications/application/send-notification-email.js';
import {
  BullMqNotificationQueue,
  NOTIFICATIONS_QUEUE,
} from '../../../src/modules/notifications/infrastructure/bullmq-notification-queue.js';
import { createNotificationWorker } from '../../../src/modules/notifications/infrastructure/bullmq-notification-worker.js';
import { createLogger } from '../../../src/shared/infrastructure/logger/logger.js';
import { redisConnectionOptions } from '../../../src/shared/infrastructure/redis/redis-connection.js';
import { FakeEmailSender } from '../../support/fakes/fake-email-sender.js';

const depositJob: NotificationJob = {
  name: 'deposit-confirmation',
  data: {
    operationId: '0192f0c7-0000-7000-8000-000000000001',
    accountId: '0192f0c4-0000-7000-8000-000000000001',
    email: 'ana@example.com',
    name: 'Ana Souza',
    amount: '100.00',
    occurredAt: '2026-10-27T13:05:00.000Z',
    requestId: 'req-1',
  },
};

/** Espera `condition` ficar verdadeira (sem sleeps fixos). */
async function waitFor(condition: () => boolean | Promise<boolean>, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (!(await condition())) {
    if (Date.now() > deadline) throw new Error('condição não atingida a tempo');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe('worker de notificações', () => {
  const connection = redisConnectionOptions(inject('redisUrl'));
  let queue: BullMqNotificationQueue;
  let inspector: Queue;
  let sender: FakeEmailSender;
  let worker: Worker | undefined;

  const startWorker = () => {
    worker = createNotificationWorker({
      connection,
      sendNotificationEmail: new SendNotificationEmail(sender),
      logger: createLogger('silent'),
    });
    return worker;
  };

  beforeEach(() => {
    queue = new BullMqNotificationQueue(connection, { backoffDelayMs: 10 });
    inspector = new Queue(NOTIFICATIONS_QUEUE, { connection });
    sender = new FakeEmailSender();
    worker = undefined;
  });

  afterEach(async () => {
    await worker?.close();
    await queue.close();
    await inspector.close();
  });

  it('consome deposit-confirmation do Redis e envia o e-mail', async () => {
    startWorker();

    expect((await queue.enqueue(depositJob)).isOk).toBe(true);

    await waitFor(() => sender.sent.length === 1);
    expect(sender.sent[0]).toMatchObject({
      to: 'ana@example.com',
      toName: 'Ana Souza',
      subject: 'Depósito confirmado',
    });
    expect(sender.sent[0]?.text).toContain('R$ 100,00');
  });

  it('refaz o job quando o envio falha na 1ª tentativa', async () => {
    sender.failuresRemaining = 1;
    startWorker();

    await queue.enqueue(depositJob);

    await waitFor(() => sender.sent.length === 1);
    expect(sender.calls).toBe(2);
  });

  it('enfileirar duas vezes com o mesmo operationId gera um único job', async () => {
    await queue.enqueue(depositJob);
    await queue.enqueue(depositJob);

    const jobs = await inspector.getJobs(['waiting', 'delayed', 'active', 'completed']);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.id).toBe(`deposit-confirmation-${depositJob.data.operationId}`);

    startWorker();
    await waitFor(async () => (await inspector.getCompletedCount()) === 1);
    expect(sender.sent).toHaveLength(1);
  });
});
