import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { queryKeys } from '../../../src/interface/queries/query-keys';
import { renderWithProviders } from '../support/render';

const SESSION = { expiresInMs: 60 * 60 * 1000 };

/** Escuta o canal `session` como uma outra aba faria. */
const listenToSessionChannel = () => {
  const channel = new BroadcastChannel('session');
  const received: unknown[] = [];
  channel.onmessage = (event: MessageEvent<unknown>) => {
    received.push(event.data);
  };
  return { received, close: () => channel.close() };
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const renderAuthenticated = async (initialPath = '/') => {
  const result = await renderWithProviders(null, { session: SESSION, initialPath });
  cleanups.push(result.app.sessionController.subscribeToOtherTabs());
  await expect.element(result.screen.getByRole('button', { name: 'Sair' })).toBeVisible();
  result.app.queryClient.setQueryData(queryKeys.balance, { balance: { cents: 99_999n } });
  return result;
};

describe('Sair', () => {
  it('limpa a sessão e o cache, avisa outras abas e vai para /login sem redirect', async () => {
    const otherTab = listenToSessionChannel();
    cleanups.push(otherTab.close);
    const { screen, app } = await renderAuthenticated('/extrato');

    await userEvent.click(screen.getByRole('button', { name: 'Sair' }));

    await expect.poll(() => app.router.state.location.pathname).toBe('/login');
    expect(app.router.state.location.searchStr).toBe('');
    expect(app.router.history.length).toBe(1);
    expect(sessionStorage.getItem('session')).toBeNull();
    expect(app.queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(app.sessionController.isActive()).toBe(false);
    await expect.poll(() => otherTab.received).toEqual([{ type: 'logout' }]);
    await expect.element(screen.getByRole('button', { name: 'Sair' })).not.toBeInTheDocument();
  });

  it('logout vindo de outra aba limpa esta aba sem republicar', async () => {
    const thirdTab = listenToSessionChannel();
    cleanups.push(thirdTab.close);
    const { app } = await renderAuthenticated('/posicao');

    const sender = new BroadcastChannel('session');
    sender.postMessage({ type: 'logout' });
    sender.close();

    await expect.poll(() => app.router.state.location.pathname).toBe('/login');
    expect(app.router.state.location.searchStr).toBe('');
    expect(sessionStorage.getItem('session')).toBeNull();
    expect(app.queryClient.getQueryCache().getAll()).toHaveLength(0);
    await settle();
    // Só a mensagem original: a aba que recebeu não republica.
    expect(thirdTab.received).toEqual([{ type: 'logout' }]);
  });

  it('após sair, abrir / redireciona para /login?redirect=%2F sem renderizar dados', async () => {
    const { screen, app } = await renderAuthenticated('/');
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }));
    await expect.poll(() => app.router.state.location.pathname).toBe('/login');

    await app.router.navigate({ to: '/' });

    await expect.poll(() => app.router.state.location.pathname).toBe('/login');
    expect(app.router.state.location.search).toEqual({ redirect: '/' });
    expect(screen.getByRole('heading', { name: 'Dashboard' }).query()).toBeNull();
    expect(screen.getByRole('button', { name: 'Sair' }).query()).toBeNull();
    expect(app.queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
