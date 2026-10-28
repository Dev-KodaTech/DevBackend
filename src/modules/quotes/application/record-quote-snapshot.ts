import type {
  PersistenceFailure,
  QuoteUnavailable,
} from '../../../shared/application/app-error.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import { floorToSlot } from '../domain/quote-slot.js';
import type { QuoteCache } from './quote-cache.js';
import type { QuoteProvider } from './quote-provider.js';
import type { QuoteSnapshot, QuoteSnapshotRepository } from './quote-snapshot-repository.js';

/**
 * Grava o snapshot do slot agendado (research.md R9). O slot vem de `scheduledAt`, e não do
 * relógio, para que as novas tentativas continuem no mesmo slot.
 */
export class RecordQuoteSnapshot {
  constructor(
    private readonly provider: QuoteProvider,
    private readonly snapshots: QuoteSnapshotRepository,
    private readonly cache: QuoteCache,
  ) {}

  async execute(
    scheduledAt: Date,
  ): Promise<Result<QuoteSnapshot, QuoteUnavailable | PersistenceFailure>> {
    const fetched = await this.provider.fetchCurrent();
    if (!fetched.isOk) return fetched;

    const { buyPrice, sellPrice, quotedAt } = fetched.value;
    const snapshot: QuoteSnapshot = {
      slotAt: floorToSlot(scheduledAt),
      buyPrice,
      sellPrice,
      quotedAt,
    };
    const inserted = await this.snapshots.insertIgnoringDuplicate(snapshot);
    if (!inserted.isOk) return inserted;

    // Cache é best-effort: sem invalidação, o histórico expira pelo TTL de 10 min.
    await this.cache.setCurrent(fetched.value);
    await this.cache.invalidateHistory();
    return ok(snapshot);
  }
}
