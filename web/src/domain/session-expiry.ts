/** Margem para encerrar a sessão antes de o token expirar na API. */
export const EXPIRY_MARGIN_MS = 5_000;

export const computeExpiresAt = (loginAt: number, expiresInSeconds: number): number =>
  loginAt + expiresInSeconds * 1000 - EXPIRY_MARGIN_MS;

export const remainingMs = (expiresAt: number, now: number): number => Math.max(0, expiresAt - now);

export const isExpired = (expiresAt: number, now: number): boolean => now >= expiresAt;
