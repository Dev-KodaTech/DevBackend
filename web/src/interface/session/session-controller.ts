import type { QueryClient } from '@tanstack/react-query';
import type { SessionBroadcast, SessionStorage } from '../../application/ports';
import type { LoginSession } from '../../domain/models';
import { computeExpiresAt, isExpired, remainingMs } from '../../domain/session-expiry';
import { pathnameOf, type ProtectedPath } from '../router/protected-paths';
import type { SessionStore } from './session-store';

export const FINANCIAL_MUTATION_KEYS = ['deposit', 'purchase', 'redemption'] as const;

export const isFinancialMutationKey = (key: readonly unknown[] | undefined): boolean =>
  (FINANCIAL_MUTATION_KEYS as readonly unknown[]).includes(key?.[0]);

export type ExpiryReason = 'expired' | 'expired-during-operation';

export interface LoginNavigation {
  readonly to: '/login';
  readonly search?: { readonly reason: ExpiryReason; readonly redirect: ProtectedPath };
  readonly replace: true;
}

/** O mínimo do roteador de que a sessão precisa (facilita testes com roteador falso). */
export interface SessionRouter {
  readonly pathname: string;
  navigate(navigation: LoginNavigation): void;
}

export interface SessionControllerDeps {
  readonly store: SessionStore;
  readonly storage: SessionStorage;
  readonly broadcast: SessionBroadcast;
  readonly queryClient: QueryClient;
  readonly getRouter: () => SessionRouter;
  readonly now: () => number;
}

export interface SessionController {
  /** Sessão presente e dentro do prazo (checagem pura, sem efeitos). */
  isActive(): boolean;
  /** Tempo até a expiração; `null` sem sessão. */
  msUntilExpiry(): number | null;
  /** Avisa a cada início ou fim de sessão (ex.: para reagendar o timer de expiração). */
  onChange(listener: () => void): () => void;
  login(session: LoginSession): void;
  logout(): void;
  expire(reason: ExpiryReason): void;
  /** Antes de cada requisição autenticada; expirada → dispara `expire` e devolve `false`. */
  ensureActive(): boolean;
  handleUnauthenticated(input: { origin: 'query' | 'financial-mutation' }): void;
  /** Descarta a sessão local sem navegar nem avisar outras abas (guarda de rota). */
  reset(): void;
  subscribeToOtherTabs(): () => void;
}

export const createSessionController = ({
  store,
  storage,
  broadcast,
  queryClient,
  getRouter,
  now,
}: SessionControllerDeps): SessionController => {
  const reset = (): void => {
    storage.clear();
    store.getState().clear();
    queryClient.clear();
  };

  const hasPendingFinancialMutation = (): boolean =>
    queryClient
      .getMutationCache()
      .getAll()
      .some(
        (mutation) =>
          mutation.state.status === 'pending' &&
          isFinancialMutationKey(mutation.options.mutationKey),
      );

  const isActive = (): boolean => {
    const { token, expiresAt } = store.getState();
    return token !== null && expiresAt !== null && !isExpired(expiresAt, now());
  };

  const endLocally = (): void => {
    reset();
    getRouter().navigate({ to: '/login', replace: true });
  };

  const expire = (reason: ExpiryReason): void => {
    if (store.getState().status === 'anonymous') return;
    // Mutation financeira sem resposta no instante da expiração: resultado desconhecido.
    const effectiveReason = hasPendingFinancialMutation() ? 'expired-during-operation' : reason;
    const router = getRouter();
    const redirect = pathnameOf({ pathname: router.pathname });
    reset();
    router.navigate({ to: '/login', search: { reason: effectiveReason, redirect }, replace: true });
  };

  return {
    isActive,

    msUntilExpiry() {
      const { expiresAt } = store.getState();
      return expiresAt === null ? null : remainingMs(expiresAt, now());
    },

    onChange(listener) {
      return store.subscribe(listener);
    },

    login({ token, expiresInSeconds }) {
      const session = { token, expiresAt: computeExpiresAt(now(), expiresInSeconds) };
      store.getState().start(session);
      // Sem armazenamento disponível a sessão segue só em memória.
      storage.save(session);
    },

    logout() {
      endLocally();
      broadcast.publish({ type: 'logout' });
    },

    expire,

    ensureActive() {
      if (isActive()) return true;
      expire('expired');
      return false;
    },

    handleUnauthenticated({ origin }) {
      expire(origin === 'financial-mutation' ? 'expired-during-operation' : 'expired');
    },

    reset,

    subscribeToOtherTabs() {
      return broadcast.subscribe((message) => {
        if (message.type === 'logout' && store.getState().status === 'authenticated') {
          endLocally();
        }
      });
    },
  };
};
