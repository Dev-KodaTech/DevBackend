import type {
  EmailMessage,
  EmailSender,
} from '../../../src/modules/notifications/application/email-sender.js';
import { unexpected, type Unexpected } from '../../../src/shared/application/app-error.js';
import { err, ok, type Result } from '../../../src/shared/domain/result.js';

/** Registra as mensagens enviadas; `failuresRemaining = n` faz as próximas `n` chamadas falharem. */
export class FakeEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];
  calls = 0;
  failuresRemaining = 0;

  send(message: EmailMessage): Promise<Result<void, Unexpected>> {
    this.calls += 1;
    if (this.failuresRemaining > 0) {
      this.failuresRemaining -= 1;
      return Promise.resolve(err(unexpected(new Error('provedor de e-mail indisponível'))));
    }
    this.sent.push(message);
    return Promise.resolve(ok());
  }
}
