import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import { unexpected, type Unexpected } from '../../../shared/application/app-error.js';
import { BtcPrice, Quote } from '../../../shared/domain/quote.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { Redis } from '../../../shared/infrastructure/redis/redis-connection.js';
import type { QuoteCache } from '../application/quote-cache.js';
import type { QuoteSnapshot } from '../application/quote-snapshot-repository.js';

const CURRENT_KEY = 'quote:current';
const CURRENT_TTL_SECONDS = 120;
const HISTORY_KEY = 'quote:history:24h';
const HISTORY_TTL_SECONDS = 600;
const LOCK_KEY = 'quote:refresh:lock';
const LOCK_TTL_MS = 3_000;
/** Compare-and-delete: só o dono do lock o remove. */
const RELEASE_LOCK_SCRIPT = `
if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('del', KEYS[1])
end
return 0`;

const cachedQuoteSchema = z.object({
  buyPriceCents: z.string().regex(/^\d+$/),
  sellPriceCents: z.string().regex(/^\d+$/),
  quotedAt: z.iso.datetime(),
  fetchedAt: z.iso.datetime(),
});

const cachedHistorySchema = z.array(
  z.object({
    slotAt: z.iso.datetime(),
    buyPriceCents: z.string().regex(/^\d+$/),
    sellPriceCents: z.string().regex(/^\d+$/),
    quotedAt: z.iso.datetime(),
  }),
);

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function toHistory(raw: string): QuoteSnapshot[] | null {
  const parsed = cachedHistorySchema.safeParse(parseJson(raw));
  if (!parsed.success) return null;

  const points: QuoteSnapshot[] = [];
  for (const point of parsed.data) {
    const buyPrice = BtcPrice.fromCentsPerBtc(BigInt(point.buyPriceCents));
    const sellPrice = BtcPrice.fromCentsPerBtc(BigInt(point.sellPriceCents));
    if (!buyPrice.isOk || !sellPrice.isOk) return null;
    points.push({
      slotAt: new Date(point.slotAt),
      buyPrice: buyPrice.value,
      sellPrice: sellPrice.value,
      quotedAt: new Date(point.quotedAt),
    });
  }
  return points;
}

function toQuote(raw: string): Quote | null {
  const parsed = cachedQuoteSchema.safeParse(parseJson(raw));
  if (!parsed.success) return null;

  const buyPrice = BtcPrice.fromCentsPerBtc(BigInt(parsed.data.buyPriceCents));
  const sellPrice = BtcPrice.fromCentsPerBtc(BigInt(parsed.data.sellPriceCents));
  if (!buyPrice.isOk || !sellPrice.isOk) return null;

  const quote = Quote.create({
    buyPrice: buyPrice.value,
    sellPrice: sellPrice.value,
    quotedAt: new Date(parsed.data.quotedAt),
    fetchedAt: new Date(parsed.data.fetchedAt),
  });
  return quote.isOk ? quote.value : null;
}

/**
 * `quote:current` (JSON com preços em string, TTL 120 s), `quote:refresh:lock` e
 * `quote:history:24h` (lista com preços em string, TTL 10 min) (data-model.md).
 */
export class RedisQuoteCache implements QuoteCache {
  constructor(private readonly redis: Redis) {}

  async getCurrent(): Promise<Quote | null> {
    try {
      const raw = await this.redis.get(CURRENT_KEY);
      return raw === null ? null : toQuote(raw);
    } catch {
      return null;
    }
  }

  async setCurrent(quote: Quote): Promise<Result<void, Unexpected>> {
    const value = JSON.stringify({
      buyPriceCents: quote.buyPrice.centsPerBtc.toString(),
      sellPriceCents: quote.sellPrice.centsPerBtc.toString(),
      quotedAt: quote.quotedAt.toISOString(),
      fetchedAt: quote.fetchedAt.toISOString(),
    });
    try {
      await this.redis.set(CURRENT_KEY, value, 'EX', CURRENT_TTL_SECONDS);
      return ok();
    } catch (error) {
      return err(unexpected(error));
    }
  }

  async tryAcquireRefreshLock(): Promise<Result<string | null, Unexpected>> {
    const token = randomUUID();
    try {
      const reply = await this.redis.set(LOCK_KEY, token, 'PX', LOCK_TTL_MS, 'NX');
      return ok(reply === 'OK' ? token : null);
    } catch (error) {
      return err(unexpected(error));
    }
  }

  async releaseRefreshLock(token: string): Promise<Result<void, Unexpected>> {
    try {
      await this.redis.eval(RELEASE_LOCK_SCRIPT, 1, LOCK_KEY, token);
      return ok();
    } catch (error) {
      return err(unexpected(error));
    }
  }

  async getHistory(): Promise<QuoteSnapshot[] | null> {
    try {
      const raw = await this.redis.get(HISTORY_KEY);
      return raw === null ? null : toHistory(raw);
    } catch {
      return null;
    }
  }

  async setHistory(points: readonly QuoteSnapshot[]): Promise<Result<void, Unexpected>> {
    const value = JSON.stringify(
      points.map((point) => ({
        slotAt: point.slotAt.toISOString(),
        buyPriceCents: point.buyPrice.centsPerBtc.toString(),
        sellPriceCents: point.sellPrice.centsPerBtc.toString(),
        quotedAt: point.quotedAt.toISOString(),
      })),
    );
    try {
      await this.redis.set(HISTORY_KEY, value, 'EX', HISTORY_TTL_SECONDS);
      return ok();
    } catch (error) {
      return err(unexpected(error));
    }
  }

  async invalidateHistory(): Promise<Result<void, Unexpected>> {
    try {
      await this.redis.del(HISTORY_KEY);
      return ok();
    } catch (error) {
      return err(unexpected(error));
    }
  }
}
