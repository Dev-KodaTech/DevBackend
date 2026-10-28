import type { PersistenceFailure } from '../../../shared/application/app-error.js';
import type { BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import type { Result } from '../../../shared/domain/result.js';

export type SatsVolume = { readonly bought: BitcoinAmount; readonly sold: BitcoinAmount };

export interface VolumeReader {
  /**
   * Soma de `PURCHASE` (bought) e `REDEMPTION` (sold) de todas as contas com
   * `occurredAt ∈ [startInclusive, endExclusive)`; reinvestimentos não contam.
   */
  sumSats(
    startInclusive: Date,
    endExclusive: Date,
  ): Promise<Result<SatsVolume, PersistenceFailure>>;
}
