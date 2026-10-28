import type { PersistenceFailure } from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import type { InfoLogger } from '../../../shared/application/logger.js';
import type { Result } from '../../../shared/domain/result.js';
import type { QuoteSnapshotRepository } from './quote-snapshot-repository.js';

/** Retenção do histórico de cotação (FR-017). */
export const QUOTE_RETENTION_MS = 90 * 24 * 60 * 60_000;

export class PurgeOldQuotes {
  constructor(
    private readonly snapshots: QuoteSnapshotRepository,
    private readonly clock: Clock,
    private readonly logger: InfoLogger,
  ) {}

  async execute(): Promise<Result<number, PersistenceFailure>> {
    const cutoff = new Date(this.clock.now().getTime() - QUOTE_RETENTION_MS);
    const removed = await this.snapshots.deleteOlderThan(cutoff);
    if (removed.isOk) {
      this.logger.info(
        { removed: removed.value, cutoff: cutoff.toISOString() },
        'Snapshots de cotação expurgados',
      );
    }
    return removed;
  }
}
