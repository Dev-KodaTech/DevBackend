import { beforeEach, describe, expect, it } from 'vitest';

import { GetDailyVolume } from '../../../../../src/modules/investments/application/get-daily-volume.js';
import type {
  SatsVolume,
  VolumeReader,
} from '../../../../../src/modules/investments/application/volume-reader.js';
import { persistenceFailure } from '../../../../../src/shared/application/app-error.js';
import { BitcoinAmount } from '../../../../../src/shared/domain/bitcoin-amount.js';
import { err, ok, type Result } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};

const sats = (value: bigint) => unwrap(BitcoinAmount.fromSats(value));

type ReaderCall = { startInclusive: Date; endExclusive: Date };

describe('GetDailyVolume', () => {
  let calls: ReaderCall[];
  let stored: Result<SatsVolume, ReturnType<typeof persistenceFailure>>;
  // 2026-10-27 10:00 em São Paulo.
  const clock = new FakeClock('2026-10-27T13:00:00.000Z');

  const reader: VolumeReader = {
    sumSats: (startInclusive, endExclusive) => {
      calls.push({ startInclusive, endExclusive });
      return Promise.resolve(stored);
    },
  };

  const getDailyVolume = () => new GetDailyVolume(reader, clock).execute();

  beforeEach(() => {
    calls = [];
    stored = ok({ bought: sats(300_000n), sold: sats(50_000n) });
  });

  it('consulta [início de hoje em SP, início de amanhã em SP) e devolve as somas', async () => {
    const result = unwrap(await getDailyVolume());

    expect(calls).toEqual([
      {
        startInclusive: new Date('2026-10-27T03:00:00.000Z'),
        endExclusive: new Date('2026-10-28T03:00:00.000Z'),
      },
    ]);
    expect(result.date.toString()).toBe('2026-10-27');
    expect(result.btcBought.sats).toBe(300_000n);
    expect(result.btcSold.sats).toBe(50_000n);
  });

  it('às 23:30 de SP (02:30Z do dia seguinte) o dia ainda é o de SP', async () => {
    const lateClock = new FakeClock('2026-10-28T02:30:00.000Z');

    const result = unwrap(await new GetDailyVolume(reader, lateClock).execute());

    expect(result.date.toString()).toBe('2026-10-27');
    expect(calls[0]?.startInclusive).toEqual(new Date('2026-10-27T03:00:00.000Z'));
    expect(calls[0]?.endExclusive).toEqual(new Date('2026-10-28T03:00:00.000Z'));
  });

  it('sem operações → zeros', async () => {
    stored = ok({ bought: BitcoinAmount.ZERO, sold: BitcoinAmount.ZERO });

    const result = unwrap(await getDailyVolume());

    expect(result.btcBought.isZero()).toBe(true);
    expect(result.btcSold.isZero()).toBe(true);
  });

  it('propaga PersistenceFailure do reader', async () => {
    stored = err(persistenceFailure());

    expect(await getDailyVolume()).toEqual(err(persistenceFailure()));
  });
});
