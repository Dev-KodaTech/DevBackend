import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  SessionBroadcast,
  SessionMessage,
  SessionStorage,
  StoredSession,
} from '../../../src/application/ports';
import { ok } from '../../../src/domain/result';
import {
  createSessionController,
  type LoginNavigation,
} from '../../../src/interface/session/session-controller';
import { createSessionStore } from '../../../src/interface/session/session-store';

const NOW = 1_800_000_000_000;

const fakeStorage = (initial: StoredSession | null = null) => {
  let saved = initial;
  const storage = {
    load: vi.fn(() => saved),
    save: vi.fn((session: StoredSession) => {
      saved = session;
      return ok(undefined);
    }),
    clear: vi.fn(() => {
      saved = null;
    }),
  } satisfies SessionStorage;
  return { storage, current: () => saved };
};

const fakeBroadcast = () => {
  let listener: ((message: SessionMessage) => void) | null = null;
  const broadcast = {
    publish: vi.fn(),
    subscribe: vi.fn((handler: (message: SessionMessage) => void) => {
      listener = handler;
      return () => {
        listener = null;
      };
    }),
  } satisfies SessionBroadcast;
  return { broadcast, receive: (message: SessionMessage) => listener?.(message) };
};

const setup = ({
  stored = null,
  pathname = '/extrato',
}: { stored?: StoredSession | null; pathname?: string } = {}) => {
  let now = NOW;
  const clock = () => now;
  const { storage, current } = fakeStorage(stored);
  const { broadcast, receive } = fakeBroadcast();
  const store = createSessionStore(storage, clock);
  const queryClient = new QueryClient();
  const navigations: LoginNavigation[] = [];
  const router = {
    pathname,
    navigate: (navigation: LoginNavigation) => {
      navigations.push(navigation);
    },
  };
  const controller = createSessionController({
    store,
    storage,
    broadcast,
    queryClient,
    getRouter: () => router,
    now: clock,
  });
  return {
    controller,
    store,
    storage,
    storedSession: current,
    broadcast,
    receive,
    queryClient,
    navigations,
    advance: (ms: number) => {
      now += ms;
    },
  };
};

const ACTIVE = { token: 'jwt', expiresAt: NOW + 60_000 };

describe('login', () => {
  it('grava store e storage com expiresAt já descontada a margem', () => {
    const { controller, store, storedSession } = setup();
    controller.login({ token: 'jwt', expiresInSeconds: 3600 });
    const expected = { token: 'jwt', expiresAt: NOW + 3_600_000 - 5_000 };
    expect(store.getState()).toMatchObject({ ...expected, status: 'authenticated' });
    expect(storedSession()).toEqual(expected);
  });
});

describe('logout', () => {
  it('limpa storage, store e queryClient, publica logout e navega para /login com replace', () => {
    const { controller, store, storage, queryClient, broadcast, navigations } = setup({
      stored: ACTIVE,
    });
    queryClient.setQueryData(['balance'], { balance: 1 });
    const clear = vi.spyOn(queryClient, 'clear');

    controller.logout();

    expect(storage.clear).toHaveBeenCalled();
    expect(store.getState()).toMatchObject({ token: null, status: 'anonymous' });
    expect(clear).toHaveBeenCalled();
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    expect(broadcast.publish).toHaveBeenCalledExactlyOnceWith({ type: 'logout' });
    expect(navigations).toEqual([{ to: '/login', replace: true }]);
  });
});

describe('expire', () => {
  it('navega para /login com reason e redirect da tela atual', () => {
    const { controller, store, navigations } = setup({ stored: ACTIVE, pathname: '/extrato' });
    controller.expire('expired');
    expect(store.getState().status).toBe('anonymous');
    expect(navigations).toEqual([
      { to: '/login', search: { reason: 'expired', redirect: '/extrato' }, replace: true },
    ]);
  });

  it('redirect fora das rotas protegidas cai em /', () => {
    const { controller, navigations } = setup({ stored: ACTIVE, pathname: '/qualquer' });
    controller.expire('expired');
    expect(navigations[0]?.search?.redirect).toBe('/');
  });

  it('mutation financeira pendente → expired-during-operation', async () => {
    const { controller, queryClient, navigations } = setup({
      stored: ACTIVE,
      pathname: '/deposito',
    });
    const mutation = queryClient.getMutationCache().build(queryClient, {
      mutationKey: ['deposit'],
      mutationFn: () => new Promise(() => undefined),
    });
    void mutation.execute(undefined);
    await vi.waitFor(() => {
      expect(mutation.state.status).toBe('pending');
    });

    controller.expire('expired');

    expect(navigations[0]?.search).toEqual({
      reason: 'expired-during-operation',
      redirect: '/deposito',
    });
  });

  it('é idempotente quando já anônimo', () => {
    const { controller, navigations } = setup({ stored: ACTIVE });
    controller.expire('expired');
    controller.expire('expired');
    expect(navigations).toHaveLength(1);
  });
});

describe('ensureActive', () => {
  it('verdadeiro dentro do prazo', () => {
    const { controller, navigations } = setup({ stored: ACTIVE });
    expect(controller.ensureActive()).toBe(true);
    expect(navigations).toEqual([]);
  });

  it('falso e dispara expire quando expirada', () => {
    const { controller, advance, navigations } = setup({ stored: ACTIVE });
    advance(60_000);
    expect(controller.ensureActive()).toBe(false);
    expect(navigations[0]?.search?.reason).toBe('expired');
  });
});

describe('handleUnauthenticated', () => {
  it.each([
    ['query', 'expired'],
    ['financial-mutation', 'expired-during-operation'],
  ] as const)('origem %s → reason %s', (origin, reason) => {
    const { controller, navigations } = setup({ stored: ACTIVE });
    controller.handleUnauthenticated({ origin });
    expect(navigations[0]?.search?.reason).toBe(reason);
  });
});

describe('outras abas', () => {
  it('mensagem logout executa a limpeza sem republicar', () => {
    const { controller, receive, store, broadcast, navigations } = setup({ stored: ACTIVE });
    const unsubscribe = controller.subscribeToOtherTabs();
    receive({ type: 'logout' });
    expect(store.getState().status).toBe('anonymous');
    expect(navigations).toEqual([{ to: '/login', replace: true }]);
    expect(broadcast.publish).not.toHaveBeenCalled();
    unsubscribe();
  });
});

describe('rehidratação', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('restaura sessão com expiresAt > now', () => {
    const { store } = setup({ stored: ACTIVE });
    expect(store.getState()).toMatchObject({ token: 'jwt', status: 'authenticated' });
  });

  it('ignora e remove sessão com expiresAt <= now', () => {
    const { store, storage } = setup({ stored: { token: 'jwt', expiresAt: NOW } });
    expect(store.getState()).toMatchObject({ token: null, status: 'anonymous' });
    expect(storage.clear).toHaveBeenCalled();
  });
});
