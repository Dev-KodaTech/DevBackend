import type { Unexpected } from '../../../shared/application/app-error.js';
import type { Result } from '../../../shared/domain/result.js';

export type EmailMessage = {
  readonly to: string;
  readonly toName: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
};

export interface EmailSender {
  send(message: EmailMessage): Promise<Result<void, Unexpected>>;
}
