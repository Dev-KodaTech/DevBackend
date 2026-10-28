import { beforeEach, describe, expect, it } from 'vitest';

import type { NotificationJob } from '../../../../../src/modules/notifications/application/notification-queue.js';
import { SendNotificationEmail } from '../../../../../src/modules/notifications/application/send-notification-email.js';
import { FakeEmailSender } from '../../../../support/fakes/fake-email-sender.js';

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

describe('SendNotificationEmail', () => {
  let sender: FakeEmailSender;
  let sendNotificationEmail: SendNotificationEmail;

  beforeEach(() => {
    sender = new FakeEmailSender();
    sendNotificationEmail = new SendNotificationEmail(sender);
  });

  it('deposit-confirmation → e-mail "Depósito confirmado" com o valor em pt-BR', async () => {
    const result = await sendNotificationEmail.execute(depositJob);

    expect(result.isOk).toBe(true);
    expect(sender.sent).toHaveLength(1);
    const [message] = sender.sent;
    expect(message).toMatchObject({
      to: 'ana@example.com',
      toName: 'Ana Souza',
      subject: 'Depósito confirmado',
    });
    expect(message?.text).toContain('R$ 100,00');
    expect(message?.html).toContain('R$ 100,00');
    expect(message?.text).toContain('Ana Souza');
  });

  it('escapa o nome do cliente no HTML', async () => {
    await sendNotificationEmail.execute({
      ...depositJob,
      data: { ...depositJob.data, name: '<script>alert(1)</script>' },
    });

    expect(sender.sent[0]?.html).not.toContain('<script>');
    expect(sender.sent[0]?.html).toContain('&lt;script&gt;');
  });

  it('falha do EmailSender → err (para o BullMQ refazer)', async () => {
    sender.failuresRemaining = 1;

    const result = await sendNotificationEmail.execute(depositJob);

    expect(result).toMatchObject({ isOk: false, error: { kind: 'Unexpected' } });
    expect(sender.sent).toHaveLength(0);
  });
});
