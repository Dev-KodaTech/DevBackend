import type {
  QuoteSnapshot,
  QuoteSnapshotRepository,
} from '../../../src/modules/quotes/application/quote-snapshot-repository.js';
import {
  persistenceFailure,
  type PersistenceFailure,
} from '../../../src/shared/application/app-error.js';
import { err, ok, type Result } from '../../../src/shared/domain/result.js';

/** Snapshots em memória com `slotAt` único; `shouldFail` simula o banco fora do ar. */
export class InMemoryQuoteSnapshotRepository implements QuoteSnapshotRepository {
  readonly snapshots: QuoteSnapshot[] = [];
  readonly listCalls: Date[] = [];
  readonly deleteCalls: Date[] = [];
  shouldFail = false;

  insertIgnoringDuplicate(snapshot: QuoteSnapshot): Promise<Result<void, PersistenceFailure>> {
    if (this.shouldFail) return Promise.resolve(err(persistenceFailure()));
    const isDuplicate = this.snapshots.some(
      (s) => s.slotAt.getTime() === snapshot.slotAt.getTime(),
    );
    if (!isDuplicate) this.snapshots.push(snapshot);
    return Promise.resolve(ok());
  }

  listSince(instant: Date): Promise<Result<QuoteSnapshot[], PersistenceFailure>> {
    this.listCalls.push(instant);
    if (this.shouldFail) return Promise.resolve(err(persistenceFailure()));
    const points = this.snapshots
      .filter((s) => s.slotAt.getTime() > instant.getTime())
      .sort((a, b) => a.slotAt.getTime() - b.slotAt.getTime());
    return Promise.resolve(ok(points));
  }

  deleteOlderThan(cutoff: Date): Promise<Result<number, PersistenceFailure>> {
    this.deleteCalls.push(cutoff);
    if (this.shouldFail) return Promise.resolve(err(persistenceFailure()));
    const kept = this.snapshots.filter((s) => s.slotAt.getTime() >= cutoff.getTime());
    const removed = this.snapshots.length - kept.length;
    this.snapshots.splice(0, this.snapshots.length, ...kept);
    return Promise.resolve(ok(removed));
  }
}
