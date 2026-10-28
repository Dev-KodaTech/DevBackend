import { beforeEach, describe, expect, it } from 'vitest';

import { GetCurrentQuote } from '../../../../../src/modules/quotes/application/get-current-quote.js';
import { quoteUnavailable } from '../../../../../src/shared/application/app-error.js';
import type { Quote } from '../../../../../src/shared/domain/quote.js';
import { err, type Result } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';
import { buildQuote, FakeQuoteProvider } from '../../../../support/fakes/fake-quote-provider.js';
import { InMemoryQuoteCache } from '../../../../support/fakes/in-memory-quote-cache.js';

const NOW = new Date('2026-10-27T13:00:00.000Z');
const secondsAgo = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);

const cachedQuote = (fetchedAt: Date): Quote =>
  buildQuote({ buyPriceCents: 40000000n, sellPriceCents: 40000100n }, fetchedAt);

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};

describe('GetCurrentQuote', () => {
  let clock: FakeClock;
  let provider: FakeQuoteProvider;
  let cache: InMemoryQuoteCache;
  let sleeps: number[];
  /** Executado a cada ciclo de espera (depois de avançar o relógio). */
  let onSleep: (cycle: number) => void;

  const build = () =>
    new GetCurrentQuote(provider, cache, clock, (ms) => {
      sleeps.push(ms);
      clock.advance(ms);
      onSleep(sleeps.length);
      return Promise.resolve();
    });

  beforeEach(() => {
    clock = new FakeClock(NOW);
    provider = new FakeQuoteProvider(clock);
    cache = new InMemoryQuoteCache();
    sleeps = [];
    onSleep = () => undefined;
  });

  it('cache com fetchedAt de 60 s atrás → usa sem chamar a fonte', async () => {
    const cached = cachedQuote(secondsAgo(60));
    cache.current = cached;

    const quote = unwrap(await build().execute());

    expect(quote).toBe(cached);
    expect(provider.calls).toBe(0);
    expect(cache.lockAttempts).toBe(0);
  });

  it('cache de 61 s → obtém o lock, busca, grava e libera o lock', async () => {
    cache.current = cachedQuote(secondsAgo(61));

    const quote = unwrap(await build().execute());

    expect(provider.calls).toBe(1);
    expect(quote.sellPrice.centsPerBtc).toBe(43286900n);
    expect(quote.buyPrice.centsPerBtc).toBe(43286800n);
    expect(quote.fetchedAt).toEqual(NOW);
    expect(cache.writes).toEqual([quote]);
    expect(cache.current).toBe(quote);
    expect(cache.releasedTokens).toEqual(['lock-1']);
    expect(cache.lockOwner).toBeNull();
  });

  it('cache vazio → busca na fonte', async () => {
    const quote = unwrap(await build().execute());

    expect(provider.calls).toBe(1);
    expect(cache.current).toBe(quote);
  });

  it('lock ocupado → espera em ciclos de 100 ms por cache novo e o usa', async () => {
    cache.current = cachedQuote(secondsAgo(61));
    cache.holdLock();
    onSleep = (cycle) => {
      // Outra réplica grava a cotação nova durante a espera.
      if (cycle === 3) cache.current = cachedQuote(clock.now());
    };

    const quote = unwrap(await build().execute());

    expect(quote.fetchedAt).toEqual(new Date(NOW.getTime() + 300));
    expect(sleeps).toEqual([100, 100, 100]);
    expect(provider.calls).toBe(0);
    expect(cache.lockOwner).toBe('other-process');
  });

  it('lock ocupado e nada novo em 2,5 s → QuoteUnavailable sem chamar a fonte', async () => {
    cache.current = cachedQuote(secondsAgo(61));
    cache.holdLock();

    const result = await build().execute();

    expect(result).toEqual(err(quoteUnavailable()));
    expect(sleeps.reduce((total, ms) => total + ms, 0)).toBe(2500);
    expect(sleeps.every((ms) => ms === 100)).toBe(true);
    expect(provider.calls).toBe(0);
    expect(cache.releasedTokens).toEqual([]);
  });

  it('fonte falha e sem cache ≤ 60 s → QuoteUnavailable e libera o lock', async () => {
    cache.current = cachedQuote(secondsAgo(90));
    provider.shouldFail = true;

    const result = await build().execute();

    expect(result).toEqual(err(quoteUnavailable()));
    expect(provider.calls).toBe(1);
    expect(cache.writes).toEqual([]);
    expect(cache.lockOwner).toBeNull();
  });

  it('duas chamadas simultâneas no mesmo processo → uma única chamada à fonte', async () => {
    provider.delayMs = 20;
    const getCurrentQuote = build();

    const [first, second] = await Promise.all([
      getCurrentQuote.execute(),
      getCurrentQuote.execute(),
    ]);

    expect(provider.calls).toBe(1);
    expect(unwrap(second)).toBe(unwrap(first));
    expect(sleeps).toEqual([]);
  });

  it('depois do single-flight, a chamada seguinte usa o cache', async () => {
    const getCurrentQuote = build();
    const first = unwrap(await getCurrentQuote.execute());

    clock.advance(30_000);
    const second = unwrap(await getCurrentQuote.execute());

    expect(second).toBe(first);
    expect(provider.calls).toBe(1);
  });
});
