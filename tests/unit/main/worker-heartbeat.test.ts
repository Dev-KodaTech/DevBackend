import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  isHeartbeatFresh,
  readHeartbeat,
  writeHeartbeat,
} from '../../../src/main/worker-heartbeat.js';

const NOW = Date.parse('2026-10-27T13:00:00.000Z');

describe('isHeartbeatFresh', () => {
  it.each([
    ['agora', NOW, true],
    ['há 15 s', NOW - 15_000, true],
    ['há 59,999 s', NOW - 59_999, true],
    ['há exatamente 60 s', NOW - 60_000, false],
    ['há 2 min', NOW - 120_000, false],
  ])('batida %s → %s', (_case, lastBeatAt, expected) => {
    expect(isHeartbeatFresh(lastBeatAt, NOW)).toBe(expected);
  });

  it('arquivo ausente (null) → falso', () => {
    expect(isHeartbeatFresh(null, NOW)).toBe(false);
  });

  it('respeita maxAgeMs customizado', () => {
    expect(isHeartbeatFresh(NOW - 5_000, NOW, 10_000)).toBe(true);
    expect(isHeartbeatFresh(NOW - 10_000, NOW, 10_000)).toBe(false);
  });
});

describe('writeHeartbeat / readHeartbeat', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'heartbeat-'));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('grava e lê o instante da batida', async () => {
    const path = join(directory, 'worker-heartbeat');

    await writeHeartbeat(path, NOW);

    expect(await readHeartbeat(path)).toBe(NOW);
  });

  it('arquivo ausente → null', async () => {
    expect(await readHeartbeat(join(directory, 'nao-existe'))).toBeNull();
  });
});
