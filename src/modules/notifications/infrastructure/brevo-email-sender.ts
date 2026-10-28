import { unexpected, type Unexpected } from '../../../shared/application/app-error.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { EmailMessage, EmailSender } from '../application/email-sender.js';

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const TIMEOUT_MS = 5_000;
const NAMED_ADDRESS = /^\s*(.+?)\s*<\s*([^<>\s]+)\s*>\s*$/;

export type BrevoEmailSenderOptions = {
  apiKey: string;
  /** `EMAIL_FROM`: `"Nome <email>"` ou só o endereço. */
  from: string;
  fetch: typeof fetch;
};

type Sender = { name?: string; email: string };

function parseSender(from: string): Sender {
  const match = NAMED_ADDRESS.exec(from);
  if (match?.[1] === undefined || match[2] === undefined) return { email: from.trim() };
  return { name: match[1], email: match[2] };
}

export class BrevoEmailSender implements EmailSender {
  private readonly sender: Sender;

  constructor(private readonly options: BrevoEmailSenderOptions) {
    this.sender = parseSender(options.from);
  }

  async send(message: EmailMessage): Promise<Result<void, Unexpected>> {
    try {
      const response = await this.options.fetch(BREVO_URL, {
        method: 'POST',
        headers: {
          'api-key': this.options.apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: this.sender,
          to: [{ email: message.to, name: message.toName }],
          subject: message.subject,
          textContent: message.text,
          htmlContent: message.html,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        return err(unexpected(new Error(`Brevo respondeu ${response.status}`)));
      }
      return ok();
    } catch (error) {
      return err(unexpected(error));
    }
  }
}
