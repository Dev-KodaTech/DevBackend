import type { PersistenceFailure } from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import type { BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import type { CivilDate } from '../../../shared/domain/civil-date.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import type { VolumeReader } from './volume-reader.js';

export type DailyVolume = {
  /** Dia corrente em America/Sao_Paulo. */
  readonly date: CivilDate;
  readonly btcBought: BitcoinAmount;
  readonly btcSold: BitcoinAmount;
};

/** Volume agregado do dia, sem dados individuais. */
export class GetDailyVolume {
  constructor(
    private readonly volumeReader: VolumeReader,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<Result<DailyVolume, PersistenceFailure>> {
    const today = this.clock.today();
    const volume = await this.volumeReader.sumSats(
      this.clock.startOfDay(today),
      this.clock.startOfDay(today.addDays(1)),
    );
    if (!volume.isOk) return volume;

    return ok({ date: today, btcBought: volume.value.bought, btcSold: volume.value.sold });
  }
}
