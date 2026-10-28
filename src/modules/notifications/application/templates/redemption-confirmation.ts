import type { NotificationJob } from '../notification-queue.js';
import type { EmailContent } from './email-content.js';
import { escapeHtml } from './escape-html.js';
import { formatBrl, formatBtc } from './format-pt-br.js';

type RedemptionConfirmationPayload = Extract<
  NotificationJob,
  { name: 'redemption-confirmation' }
>['data'];

export function redemptionConfirmation(payload: RedemptionConfirmationPayload): EmailContent {
  const amountRedeemed = formatBrl(payload.amountRedeemed);
  const btcSold = formatBtc(payload.btcSold);

  return {
    subject: 'Resgate realizado',
    text: [
      `Olá, ${payload.name}!`,
      '',
      `Seu resgate foi realizado: vendemos ${btcSold} e creditamos ${amountRedeemed} no seu saldo.`,
    ].join('\n'),
    html: [
      `<p>Olá, ${escapeHtml(payload.name)}!</p>`,
      `<p>Seu resgate foi realizado: vendemos <strong>${btcSold}</strong> e creditamos <strong>${amountRedeemed}</strong> no seu saldo.</p>`,
    ].join('\n'),
  };
}
