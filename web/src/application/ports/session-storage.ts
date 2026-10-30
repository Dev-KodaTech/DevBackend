import type { Result } from '../../domain/result';

export interface StoredSession {
  readonly token: string;
  /** Epoch ms, já com a margem de `computeExpiresAt`. */
  readonly expiresAt: number;
}

export interface SessionStorageError {
  readonly kind: 'StorageUnavailable';
}

/** Persistência da sessão no dispositivo (por aba). Nenhum método lança. */
export interface SessionStorage {
  /** Conteúdo inválido é descartado e devolve `null`. */
  load(): StoredSession | null;
  save(session: StoredSession): Result<void, SessionStorageError>;
  /** Idempotente. */
  clear(): void;
}
