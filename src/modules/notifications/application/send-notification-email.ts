import type { Unexpected } from '../../../shared/application/app-error.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import type { EmailSender } from './email-sender.js';
import type { NotificationJob } from './notification-queue.js';
import { depositConfirmation } from './templates/deposit-confirmation.js';
import type { EmailContent } from './templates/email-content.js';
import { purchaseConfirmation } from './templates/purchase-confirmation.js';
import { redemptionConfirmation } from './templates/redemption-confirmation.js';

export class SendNotificationEmail {
  constructor(private readonly emailSender: EmailSender) {}

  async execute(job: NotificationJob): Promise<Result<void, Unexpected>> {
    const content = contentFor(job);
    if (!content.isOk) return content;

    return this.emailSender.send({
      to: job.data.email,
      toName: job.data.name,
      ...content.value,
    });
  }
}

function contentFor(job: NotificationJob): Result<EmailContent, Unexpected> {
  switch (job.name) {
    case 'deposit-confirmation':
      return ok(depositConfirmation(job.data));
    case 'purchase-confirmation':
      return ok(purchaseConfirmation(job.data));
    case 'redemption-confirmation':
      return ok(redemptionConfirmation(job.data));
    default:
      return assertNever(job);
  }
}

function assertNever(value: never): never {
  throw new Error(`Job não mapeado: ${JSON.stringify(value)}`);
}
