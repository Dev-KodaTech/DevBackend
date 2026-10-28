import type { PersistenceFailure } from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import type { QuoteCache } from './quote-cache.js';
import type { QuoteSnapshot, QuoteSnapshotRepository } from './quote-snapshot-repository.js';

const HISTORY_WINDOW_MS = 24 * 60 * 60_000;

/** Histórico das últimas 24 h (research.md R10); slots sem snapshot são omitidos. */
export class GetQuoteHistory {
  constructor(
    private readonly snapshots: QuoteSnapshotRepository,
    private readonly cache: QuoteCache,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<Result<QuoteSnapshot[], PersistenceFailure>> {
    const since = new Date(this.clock.now().getTime() - HISTORY_WINDOW_MS);
    const cached = await this.cache.getHistory();
    // O cache vive até 10 min: descarta os pontos que saíram da janela nesse intervalo.
    if (cached !== null) return ok(cached.filter((point) => point.slotAt > since));

    const points = await this.snapshots.listSince(since);
    if (!points.isOk) return points;

    await this.cache.setHistory(points.value);
    return points;
  }
}
