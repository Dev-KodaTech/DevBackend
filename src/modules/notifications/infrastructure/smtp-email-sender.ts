import { createTransport, type Transporter } from 'nodemailer';

import { unexpected, type Unexpected } from '../../../shared/application/app-error.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { EmailMessage, EmailSender } from '../application/email-sender.js';

export type SmtpEmailSenderOptions = {
  host: string;
  port: number;
  /** `EMAIL_FROM`. */
  from: string;
};

/** SMTP sem autenticação nem TLS (mailpit no ambiente local). */
export class SmtpEmailSender implements EmailSender {
  private readonly transporter: Transporter;

  constructor(private readonly options: SmtpEmailSenderOptions) {
    this.transporter = createTransport({ host: options.host, port: options.port, secure: false });
  }

  async send(message: EmailMessage): Promise<Result<void, Unexpected>> {
    try {
      await this.transporter.sendMail({
        from: this.options.from,
        to: { name: message.toName, address: message.to },
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
      return ok();
    } catch (error) {
      return err(unexpected(error));
    }
  }

  close(): void {
    this.transporter.close();
  }
}
