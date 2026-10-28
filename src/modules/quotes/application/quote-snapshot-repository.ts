import type { PersistenceFailure } from '../../../shared/application/app-error.js';
import type { BtcPrice } from '../../../shared/domain/quote.js';
import type { Result } from '../../../shared/domain/result.js';

/** Ponto do histórico de cotação (`quote_snapshots`). */
export type QuoteSnapshot = {
  /** Múltiplo exato de 10 min; **UNIQUE**. */
  readonly slotAt: Date;
  /** `> 0`. */
  readonly buyPrice: BtcPrice;
  /** `> 0`, `≥ buy_price_cents`. */
  readonly sellPrice: BtcPrice;
  /** Instante informado pela fonte. */
  readonly quotedAt: Date;
};

export interface QuoteSnapshotRepository {
  /** `slotAt` já gravado → mantém a linha existente (idempotência entre retries e réplicas). */
  insertIgnoringDuplicate(snapshot: QuoteSnapshot): Promise<Result<void, PersistenceFailure>>;
  /** Snapshots com `slotAt > instant`, em ordem ascendente. */
  listSince(instant: Date): Promise<Result<QuoteSnapshot[], PersistenceFailure>>;
  /** Remove os snapshots com `slotAt < cutoff` e devolve a quantidade removida. */
  deleteOlderThan(cutoff: Date): Promise<Result<number, PersistenceFailure>>;
}
