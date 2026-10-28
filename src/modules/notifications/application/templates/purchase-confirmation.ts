import type { NotificationJob } from '../notification-queue.js';
import type { EmailContent } from './email-content.js';
import { escapeHtml } from './escape-html.js';
import { formatBrl, formatBtc } from './format-pt-br.js';

type PurchaseConfirmationPayload = Extract<
  NotificationJob,
  { name: 'purchase-confirmation' }
>['data'];

export function purchaseConfirmation(payload: PurchaseConfirmationPayload): EmailContent {
  const amountInvested = formatBrl(payload.amountInvested);
  const btcAmount = formatBtc(payload.btcAmount);
  const price = formatBrl(payload.price);

  return {
    subject: 'Compra de bitcoin realizada',
    text: [
      `Olá, ${payload.name}!`,
      '',
      `Sua compra de bitcoin foi realizada: você investiu ${amountInvested} e comprou ${btcAmount}.`,
      `Cotação utilizada: ${price} por BTC.`,
    ].join('\n'),
    html: [
      `<p>Olá, ${escapeHtml(payload.name)}!</p>`,
      `<p>Sua compra de bitcoin foi realizada: você investiu <strong>${amountInvested}</strong> e comprou <strong>${btcAmount}</strong>.</p>`,
      `<p>Cotação utilizada: ${price} por BTC.</p>`,
    ].join('\n'),
  };
}
