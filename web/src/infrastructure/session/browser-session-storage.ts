import { z } from 'zod';
import type { SessionStorage, StoredSession } from '../../application/ports';
import { err, ok } from '../../domain/result';

const KEY = 'session';

const storedSession = z.object({ token: z.string().min(1), expiresAt: z.number() });

/** Sessão em `sessionStorage` (por aba). Nenhum método lança. */
export const createBrowserSessionStorage = (
  resolveStorage: () => Storage = () => globalThis.sessionStorage,
): SessionStorage => {
  const storage = (): Storage | null => {
    try {
      return resolveStorage();
    } catch {
      return null;
    }
  };

  const clear = (): void => {
    try {
      storage()?.removeItem(KEY);
    } catch {
      // Sem armazenamento disponível não há o que limpar.
    }
  };

  return {
    load(): StoredSession | null {
      try {
        const raw = storage()?.getItem(KEY) ?? null;
        if (raw === null) return null;
        const parsed = storedSession.safeParse(JSON.parse(raw));
        if (parsed.success) return parsed.data;
      } catch {
        // JSON inválido: tratado como sessão inexistente.
      }
      clear();
      return null;
    },

    save(session) {
      try {
        const target = storage();
        if (target === null) return err({ kind: 'StorageUnavailable' });
        target.setItem(KEY, JSON.stringify({ token: session.token, expiresAt: session.expiresAt }));
        return ok(undefined);
      } catch {
        return err({ kind: 'StorageUnavailable' });
      }
    },

    clear,
  };
};
