import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { RedisQuoteCache } from '../../../src/modules/quotes/infrastructure/redis-quote-cache.js';
import {
  createRedisConnection,
  type Redis,
} from '../../../src/shared/infrastructure/redis/redis-connection.js';
import { buildQuote } from '../../support/fakes/fake-quote-provider.js';

const quote = buildQuote(
  {
    buyPriceCents: 43286800n,
    sellPriceCents: 43286900n,
    quotedAt: new Date('2026-10-27T13:09:16.000Z'),
  },
  new Date('2026-10-27T13:09:20.000Z'),
);

const unwrap = <T>(result: { isOk: true; value: T } | { isOk: false; error: unknown }): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};

describe('RedisQuoteCache', () => {
  let redis: Redis;
  let cache: RedisQuoteCache;

  beforeAll(() => {
    redis = createRedisConnection(inject('redisUrl'));
    cache = new RedisQuoteCache(redis);
  });

  afterAll(() => {
    redis.disconnect();
  });

  it('grava quote:current com TTL de 120 s e preços como string', async () => {
    unwrap(await cache.setCurrent(quote));

    expect(JSON.parse((await redis.get('quote:current')) ?? 'null')).toEqual({
      buyPriceCents: '43286800',
      sellPriceCents: '43286900',
      quotedAt: '2026-10-27T13:09:16.000Z',
      fetchedAt: '2026-10-27T13:09:20.000Z',
    });
    const ttl = await redis.ttl('quote:current');
    expect(ttl).toBeGreaterThan(115);
    expect(ttl).toBeLessThanOrEqual(120);
  });

  it('lê de volta a cotação gravada', async () => {
    unwrap(await cache.setCurrent(quote));

    const read = await cache.getCurrent();

    expect(read?.buyPrice.centsPerBtc).toBe(43286800n);
    expect(read?.sellPrice.centsPerBtc).toBe(43286900n);
    expect(read?.quotedAt).toEqual(quote.quotedAt);
    expect(read?.fetchedAt).toEqual(quote.fetchedAt);
  });

  it('chave ausente → null', async () => {
    expect(await cache.getCurrent()).toBeNull();
  });

  it.each([
    'não é json',
    '{"buyPriceCents":"1"}',
    '{"buyPriceCents":"43286900","sellPriceCents":"43286800","quotedAt":"2026-10-27T13:09:16.000Z","fetchedAt":"2026-10-27T13:09:20.000Z"}',
  ])('conteúdo inválido %s → null', async (value) => {
    await redis.set('quote:current', value);

    expect(await cache.getCurrent()).toBeNull();
  });

  it('quote:refresh:lock com NX PX 3000: a segunda aquisição falha', async () => {
    const token = unwrap(await cache.tryAcquireRefreshLock());

    expect(token).toEqual(expect.any(String));
    expect(await redis.get('quote:refresh:lock')).toBe(token);
    const pttl = await redis.pttl('quote:refresh:lock');
    expect(pttl).toBeGreaterThan(2500);
    expect(pttl).toBeLessThanOrEqual(3000);

    const other = new RedisQuoteCache(redis);
    expect(unwrap(await other.tryAcquireRefreshLock())).toBeNull();
  });

  it('liberar só remove o lock do próprio dono', async () => {
    const token = unwrap(await cache.tryAcquireRefreshLock());
    if (token === null) throw new Error('esperava obter o lock');

    unwrap(await cache.releaseRefreshLock('token-de-outro-dono'));
    expect(await redis.get('quote:refresh:lock')).toBe(token);

    unwrap(await cache.releaseRefreshLock(token));
    expect(await redis.exists('quote:refresh:lock')).toBe(0);
    expect(unwrap(await cache.tryAcquireRefreshLock())).toEqual(expect.any(String));
  });
});
