import { createStore, type StoreApi } from 'zustand/vanilla';
import type { SessionStorage, StoredSession } from '../../application/ports';
import { isExpired } from '../../domain/session-expiry';

// Só a sessão vive aqui; nenhum dado da API é copiado para o Zustand (research.md §7).

export interface SessionState {
  readonly token: string | null;
  readonly expiresAt: number | null;
  readonly status: 'anonymous' | 'authenticated';
  start(session: StoredSession): void;
  clear(): void;
}

export type SessionStore = StoreApi<SessionState>;

const ANONYMOUS = { token: null, expiresAt: null, status: 'anonymous' } as const;

/** Rehidrata do armazenamento da aba (F5) só se a sessão ainda não expirou. */
export const createSessionStore = (storage: SessionStorage, now: () => number): SessionStore => {
  const stored = storage.load();
  const isValid = stored !== null && !isExpired(stored.expiresAt, now());
  if (stored !== null && !isValid) storage.clear();

  return createStore<SessionState>()((set) => ({
    ...(isValid
      ? { token: stored.token, expiresAt: stored.expiresAt, status: 'authenticated' as const }
      : ANONYMOUS),
    start: ({ token, expiresAt }) => {
      set({ token, expiresAt, status: 'authenticated' });
    },
    clear: () => {
      set(ANONYMOUS);
    },
  }));
};
