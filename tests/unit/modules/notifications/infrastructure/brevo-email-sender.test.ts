import { describe, expect, it } from 'vitest';

import type { EmailMessage } from '../../../../../src/modules/notifications/application/email-sender.js';
import { BrevoEmailSender } from '../../../../../src/modules/notifications/infrastructure/brevo-email-sender.js';

type FetchCall = { url: string; init: RequestInit };

const message: EmailMessage = {
  to: 'ana@example.com',
  toName: 'Ana Souza',
  subject: 'Depósito confirmado',
  text: 'Recebemos R$ 100,00',
  html: '<p>Recebemos R$ 100,00</p>',
};

function fakeFetch(respond: () => Promise<Response>) {
  const calls: FetchCall[] = [];
  const fetchFn = (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: input instanceof Request ? input.url : input.toString(), init: init ?? {} });
    return respond();
  };
  return { calls, fetchFn };
}

const build = (fetchFn: typeof fetch, from = 'Bitcoin Investimentos <no-reply@example.com>') =>
  new BrevoEmailSender({ apiKey: 'brevo-key', from, fetch: fetchFn });

describe('BrevoEmailSender', () => {
  it('faz POST na API da Brevo com api-key, remetente, destinatário e conteúdo', async () => {
    const { calls, fetchFn } = fakeFetch(() =>
      Promise.resolve(new Response('{"messageId":"1"}', { status: 201 })),
    );

    const result = await build(fetchFn).send(message);

    expect(result.isOk).toBe(true);
    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(call?.init.method).toBe('POST');
    expect(call?.init.signal).toBeInstanceOf(AbortSignal);
    const headers = new Headers(call?.init.headers);
    expect(headers.get('api-key')).toBe('brevo-key');
    expect(headers.get('content-type')).toBe('application/json');
    expect(JSON.parse(call?.init.body as string)).toEqual({
      sender: { name: 'Bitcoin Investimentos', email: 'no-reply@example.com' },
      to: [{ email: 'ana@example.com', name: 'Ana Souza' }],
      subject: 'Depósito confirmado',
      textContent: 'Recebemos R$ 100,00',
      htmlContent: '<p>Recebemos R$ 100,00</p>',
    });
  });

  it('aceita EMAIL_FROM só com o endereço', async () => {
    const { calls, fetchFn } = fakeFetch(() =>
      Promise.resolve(new Response(null, { status: 201 })),
    );

    await build(fetchFn, 'no-reply@example.com').send(message);

    const body = JSON.parse(calls[0]?.init.body as string) as { sender: unknown };
    expect(body.sender).toEqual({ email: 'no-reply@example.com' });
  });

  it.each([400, 401, 500, 503])('status %i → err', async (status) => {
    const { fetchFn } = fakeFetch(() => Promise.resolve(new Response('erro', { status })));

    const result = await build(fetchFn).send(message);

    expect(result).toMatchObject({ isOk: false, error: { kind: 'Unexpected' } });
  });

  it('erro de rede → err', async () => {
    const { fetchFn } = fakeFetch(() => Promise.reject(new TypeError('fetch failed')));

    const result = await build(fetchFn).send(message);

    expect(result).toMatchObject({ isOk: false, error: { kind: 'Unexpected' } });
  });
});
