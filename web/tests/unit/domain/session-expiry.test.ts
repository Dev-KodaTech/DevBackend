import { describe, expect, it } from 'vitest';
import {
  computeExpiresAt,
  EXPIRY_MARGIN_MS,
  isExpired,
  remainingMs,
} from '../../../src/domain/session-expiry';

describe('session-expiry', () => {
  const loginAt = 1_800_000_000_000;

  it('expira 5 s antes do prazo do token', () => {
    expect(EXPIRY_MARGIN_MS).toBe(5_000);
    expect(computeExpiresAt(loginAt, 3600)).toBe(loginAt + 3_600_000 - 5_000);
  });

  it('remainingMs nunca é negativo', () => {
    expect(remainingMs(loginAt + 1_000, loginAt)).toBe(1_000);
    expect(remainingMs(loginAt, loginAt + 10_000)).toBe(0);
  });

  it('isExpired é verdadeiro a partir do instante de expiração', () => {
    expect(isExpired(loginAt, loginAt - 1)).toBe(false);
    expect(isExpired(loginAt, loginAt)).toBe(true);
    expect(isExpired(loginAt, loginAt + 1)).toBe(true);
  });
});
