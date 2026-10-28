import { readFile, writeFile } from 'node:fs/promises';

export const HEARTBEAT_PATH = '/tmp/worker-heartbeat';
export const HEARTBEAT_INTERVAL_MS = 15_000;
const MAX_AGE_MS = 60_000;

/** Grava o instante da batida (ms desde a época) no arquivo de heartbeat. */
export async function writeHeartbeat(path = HEARTBEAT_PATH, now = Date.now()): Promise<void> {
  await writeFile(path, String(now), 'utf8');
}

/** Instante da última batida; `null` se o arquivo não existir ou estiver corrompido. */
export async function readHeartbeat(path = HEARTBEAT_PATH): Promise<number | null> {
  try {
    const lastBeatAt = Number((await readFile(path, 'utf8')).trim());
    return Number.isFinite(lastBeatAt) ? lastBeatAt : null;
  } catch {
    return null;
  }
}

export function isHeartbeatFresh(
  lastBeatAt: number | null,
  now: number,
  maxAgeMs = MAX_AGE_MS,
): boolean {
  return lastBeatAt !== null && now - lastBeatAt < maxAgeMs;
}
