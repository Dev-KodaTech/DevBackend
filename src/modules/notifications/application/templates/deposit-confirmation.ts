import type { NotificationJob } from '../notification-queue.js';
import type { EmailContent } from './email-content.js';
import { escapeHtml } from './escape-html.js';
import { formatBrl } from './format-pt-br.js';

type DepositConfirmationPayload = Extract<
  NotificationJob,
  { name: 'deposit-confirmation' }
>['data'];

export function depositConfirmation(payload: DepositConfirmationPayload): EmailContent {
  const amount = formatBrl(payload.amount);

  return {
    subject: 'Depósito confirmado',
    text: [
      `Olá, ${payload.name}!`,
      '',
      `Recebemos o seu depósito de ${amount}. O valor já está disponível no seu saldo.`,
    ].join('\n'),
    html: [
      `<p>Olá, ${escapeHtml(payload.name)}!</p>`,
      `<p>Recebemos o seu depósito de <strong>${amount}</strong>. O valor já está disponível no seu saldo.</p>`,
    ].join('\n'),
  };
}
