import { describe, expect, it } from 'vitest';

import { purchaseConfirmation } from '../../../../../../src/modules/notifications/application/templates/purchase-confirmation.js';

const payload = {
  operationId: '0192f0c7-0000-7000-8000-000000000001',
  accountId: '0192f0c4-0000-7000-8000-000000000001',
  email: 'ana@example.com',
  name: 'Ana Souza',
  amountInvested: '500.00',
  btcAmount: '0.00100000',
  price: '500000.00',
  occurredAt: '2026-10-27T13:10:00.000Z',
  requestId: 'req-1',
};

describe('purchaseConfirmation', () => {
  it('assunto "Compra de bitcoin realizada" com valor investido em R$ e BTC comprado', () => {
    const content = purchaseConfirmation(payload);

    expect(content.subject).toBe('Compra de bitcoin realizada');
    for (const body of [content.text, content.html]) {
      expect(body).toContain('R$ 500,00');
      expect(body).toContain('0,00100000 BTC');
      expect(body).toContain('R$ 500.000,00');
    }
    expect(content.text).toContain('Ana Souza');
  });

  it('escapa o nome do cliente no HTML', () => {
    const content = purchaseConfirmation({ ...payload, name: '<script>alert(1)</script>' });

    expect(content.html).not.toContain('<script>');
    expect(content.html).toContain('&lt;script&gt;');
  });
});
