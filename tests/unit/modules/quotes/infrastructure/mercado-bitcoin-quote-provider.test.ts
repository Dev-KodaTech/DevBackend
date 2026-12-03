import { afterEach, describe, expect, it, vi } from 'vitest';

import { MercadoBitcoinQuoteProvider } from '../../../../../src/modules/quotes/infrastructure/mercado-bitcoin-quote-provider.js';
import { quoteUnavailable } from '../../../../../src/shared/application/app-error.js';
import { err } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';

type FetchCall = { url: string; init: RequestInit };

const SOURCE_URL = 'http://quote-source.test/api/v4/tickers?symbols=BTC-BRL';
const NOW = '2026-10-27T13:10:00.000Z';

function fakeFetch(respond: (init: RequestInit) => Promise<Response>) {
  const calls: FetchCall[] = [];
  const fetchFn = (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: input instanceof Request ? input.url : input.toString(), init: init ?? {} });
    return respond(init ?? {});
  };
  return { calls, fetchFn };
}

const jsonResponse = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const ticker = (overrides: Record<string, unknown> = {}) => [
  {
    pair: 'BTC-BRL',
    high: '440000.00000000',
    low: '430000.00000000',
    vol: '12.34567890',
    last: '432868.50000000',
    buy: '432868.00000000',
    sell: '432869.00000000',
    open: '435000.00000000',
    date: 1793150956,
    ...overrides,
  },
];

const build = (fetchFn: typeof fetch) =>
  new MercadoBitcoinQuoteProvider({ url: SOURCE_URL, fetch: fetchFn, clock: new FakeClock(NOW) });

describe('MercadoBitcoinQuoteProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('converte o ticker: buy → buyPrice, sell → sellPrice, date → quotedAt', async () => {
    const { calls, fetchFn } = fakeFetch(() => jsonResponse(ticker()));

    const result = await build(fetchFn).fetchCurrent();

    if (!result.isOk) throw new Error('esperava ok');
    expect(result.value.buyPrice.centsPerBtc).toBe(43286800n);
    expect(result.value.sellPrice.centsPerBtc).toBe(43286900n);
    expect(result.value.quotedAt).toEqual(new Date(1793150956 * 1000));
    expect(result.value.fetchedAt).toEqual(new Date(NOW));
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(SOURCE_URL);
    expect(calls[0]?.init.signal).toBeInstanceOf(AbortSignal);
  });

  it('trunca as casas além dos centavos, sem ponto flutuante', async () => {
    const { fetchFn } = fakeFetch(() =>
      jsonResponse(ticker({ buy: '432868.12999999', sell: '432869.99999999' })),
    );

    const result = await build(fetchFn).fetchCurrent();

    if (!result.isOk) throw new Error('esperava ok');
    expect(result.value.buyPrice.centsPerBtc).toBe(43286812n);
    expect(result.value.sellPrice.centsPerBtc).toBe(43286999n);
  });

  it.each([
    ['buy ausente', { buy: undefined }],
    ['sell ausente', { sell: undefined }],
    ['date ausente', { date: undefined }],
    ['buy zero', { buy: '0.00000000' }],
    ['sell negativo', { sell: '-1.00000000' }],
    ['preço abaixo de 1 centavo', { buy: '0.00999999' }],
    ['preço não numérico', { buy: 'abc' }],
    ['preço como número', { buy: 432868 }],
    ['buy > sell', { buy: '432870.00000000', sell: '432869.00000000' }],
    ['date inválida', { date: 'ontem' }],
    ['par diferente de BTC-BRL', { pair: 'ETH-BRL' }],
    ['par ausente', { pair: undefined }],
  ])('%s → QuoteUnavailable', async (_name, overrides) => {
    const { fetchFn } = fakeFetch(() => jsonResponse(ticker(overrides)));

    expect(await build(fetchFn).fetchCurrent()).toEqual(err(quoteUnavailable()));
  });

  it('seleciona o item BTC-BRL quando a resposta traz mais de um par', async () => {
    const [btc] = ticker();
    const { fetchFn } = fakeFetch(() =>
      jsonResponse([{ ...btc, pair: 'ETH-BRL', buy: '1.00000000', sell: '2.00000000' }, btc]),
    );

    const result = await build(fetchFn).fetchCurrent();

    if (!result.isOk) throw new Error('esperava ok');
    expect(result.value.buyPrice.centsPerBtc).toBe(43286800n);
    expect(result.value.sellPrice.centsPerBtc).toBe(43286900n);
  });

  it.each([{}, { ticker: {} }, [], [null], 'texto'])(
    'corpo inesperado %j → QuoteUnavailable',
    async (body) => {
      const { fetchFn } = fakeFetch(() => jsonResponse(body));

      expect(await build(fetchFn).fetchCurrent()).toEqual(err(quoteUnavailable()));
    },
  );

  it('JSON inválido → QuoteUnavailable', async () => {
    const { fetchFn } = fakeFetch(() => Promise.resolve(new Response('<html>', { status: 200 })));

    expect(await build(fetchFn).fetchCurrent()).toEqual(err(quoteUnavailable()));
  });

  it.each([301, 404, 429, 500, 503])('status %i → QuoteUnavailable', async (status) => {
    const { fetchFn } = fakeFetch(() => jsonResponse(ticker(), status));

    expect(await build(fetchFn).fetchCurrent()).toEqual(err(quoteUnavailable()));
  });

  it('timeout de 2 s → QuoteUnavailable', async () => {
    const timeout = vi
      .spyOn(AbortSignal, 'timeout')
      .mockImplementation(() =>
        AbortSignal.abort(new DOMException('The operation timed out.', 'TimeoutError')),
      );
    const { fetchFn } = fakeFetch(({ signal }) =>
      signal?.aborted === true
        ? Promise.reject(signal.reason as DOMException)
        : jsonResponse(ticker()),
    );

    const result = await build(fetchFn).fetchCurrent();

    expect(timeout).toHaveBeenCalledWith(2000);
    expect(result).toEqual(err(quoteUnavailable()));
  });

  it('erro de rede → QuoteUnavailable', async () => {
    const { fetchFn } = fakeFetch(() => Promise.reject(new TypeError('fetch failed')));

    expect(await build(fetchFn).fetchCurrent()).toEqual(err(quoteUnavailable()));
  });
});
