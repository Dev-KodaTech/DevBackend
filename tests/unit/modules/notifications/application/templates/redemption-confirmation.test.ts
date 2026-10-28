import { describe, expect, it } from 'vitest';

import { redemptionConfirmation } from '../../../../../../src/modules/notifications/application/templates/redemption-confirmation.js';

const payload = {
  operationId: '0192f0c7-0000-7000-8000-000000000001',
  accountId: '0192f0c4-0000-7000-8000-000000000001',
  email: 'ana@example.com',
  name: 'Ana Souza',
  amountRedeemed: '200.00',
  btcSold: '0.00040000',
  occurredAt: '2026-10-27T13:15:00.000Z',
  requestId: 'req-1',
};

describe('redemptionConfirmation', () => {
  it('assunto "Resgate realizado" com BTC vendido e valor resgatado em R$', () => {
    const content = redemptionConfirmation(payload);

    expect(content.subject).toBe('Resgate realizado');
    for (const body of [content.text, content.html]) {
      expect(body).toContain('0,00040000 BTC');
      expect(body).toContain('R$ 200,00');
    }
    expect(content.text).toContain('Ana Souza');
  });

  it('escapa o nome do cliente no HTML', () => {
    const content = redemptionConfirmation({ ...payload, name: '<script>alert(1)</script>' });

    expect(content.html).not.toContain('<script>');
    expect(content.html).toContain('&lt;script&gt;');
  });
});
