import type { BitcoinAmount } from '../bitcoin-amount';
import type { CivilDate } from './civil-date';

export interface DailyVolume {
  readonly date: CivilDate;
  readonly btcBought: BitcoinAmount;
  readonly btcSold: BitcoinAmount;
}
