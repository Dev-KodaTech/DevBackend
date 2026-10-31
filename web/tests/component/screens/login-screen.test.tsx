import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { RenderResult } from 'vitest-browser-react';
import { CREDENTIALS, TOKEN } from '../../msw/fixtures';
import { countRequests, scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const fillAndSubmit = async (
  screen: RenderResult,
  { email, password }: { email: string; password: string } = CREDENTIALS,
) => {
  await userEvent.fill(screen.getByLabelText('E-mail'), email);
  await userEvent.fill(screen.getByLabelText('Senha', { exact: true }), password);
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
};

const renderLogin = (search = '', options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, { initialPath: `/login${search}`, ...options });

describe('LoginScreen', () => {
  it('credenciais corretas → inicia a sessão e vai para redirect com replace', async () => {
    const { screen, app } = await renderLogin('?redirect=%2Fposicao');
    await fillAndSubmit(screen);
    await expect.poll(() => app.router.state.location.pathname).toBe('/posicao');
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Posição' })).toBeVisible();
    expect(app.sessionController.isActive()).toBe(true);
    expect(JSON.parse(sessionStorage.getItem('session') ?? '{}')).toMatchObject({ token: TOKEN });
    expect(app.router.history.length).toBe(1);
    expect(app.router.state.location.href).not.toContain(TOKEN);
    expect(countRequests('POST /v1/auth/login')).toBe(1);
  });

  it('sem redirect, vai para o Dashboard', async () => {
    const { screen, app } = await renderLogin();
    await fillAndSubmit(screen);
    await expect.poll(() => app.router.state.location.pathname).toBe('/');
    await expect
      .element(screen.getByRole('heading', { level: 1, name: 'Dashboard' }))
      .toBeVisible();
  });

  it('InvalidCredentials → uma única mensagem, sem marcar campo', async () => {
    const { screen, app } = await renderLogin('', { scenarios: scenarios.invalidCredentials() });
    await fillAndSubmit(screen, { email: 'naoexiste@example.com', password: 'qualquer' });
    const alert = screen.getByRole('alert');
    await expect.element(alert).toHaveTextContent('E-mail ou senha incorretos');
    expect(screen.getByRole('alert').all()).toHaveLength(1);
    await expect.element(screen.getByLabelText('E-mail')).not.toHaveAttribute('aria-invalid');
    await expect
      .element(screen.getByLabelText('Senha', { exact: true }))
      .not.toHaveAttribute('aria-invalid');
    expect(app.router.state.location.pathname).toBe('/login');
    expect(sessionStorage.getItem('session')).toBeNull();
  });

  it('e-mail inexistente e senha errada produzem a mesma mensagem', async () => {
    const { screen } = await renderLogin('', { scenarios: scenarios.invalidCredentials() });
    await fillAndSubmit(screen, { email: 'naoexiste@example.com', password: 'qualquer' });
    await expect.element(screen.getByRole('alert')).toBeVisible();
    const first = screen.getByRole('alert').element().textContent;
    await fillAndSubmit(screen, { email: CREDENTIALS.email, password: 'senha-errada' });
    await expect.poll(() => countRequests('POST /v1/auth/login')).toBe(2);
    await expect.element(screen.getByRole('alert')).toHaveTextContent(first ?? '');
  });

  it('RateLimited → mensagem com o tempo de espera', async () => {
    const { screen } = await renderLogin('', { scenarios: scenarios.rateLimited(30) });
    await fillAndSubmit(screen);
    await expect
      .element(screen.getByRole('alert').getByText('30 segundos', { exact: false }))
      .toBeVisible();
  });

  it.each([
    ['expired', 'Sua sessão expirou. Entre novamente para continuar.'],
    [
      'expired-during-operation',
      'Sua sessão expirou durante uma operação. Entre novamente para continuar.',
    ],
    ['account-created', 'Conta criada. Entre para continuar.'],
  ])('reason=%s exibe o aviso correspondente', async (reason, text) => {
    const { screen } = await renderLogin(`?reason=${reason}`);
    await expect.element(screen.getByRole('status')).toHaveTextContent(text);
  });

  it.each(['/evil', 'https://x', '//x.com'])(
    'redirect inválido (%s) cai em /',
    async (redirect) => {
      const { screen, app } = await renderLogin(`?redirect=${encodeURIComponent(redirect)}`);
      await fillAndSubmit(screen);
      await expect.poll(() => app.router.state.location.pathname).toBe('/');
    },
  );

  it('com sessão válida, redireciona para redirect ?? /', async () => {
    const { app } = await renderLogin('?redirect=%2Fextrato', { session: SESSION });
    await expect.poll(() => app.router.state.location.pathname).toBe('/extrato');
  });

  it('redirect=/compra + reason=expired-during-operation → /compra?notice=verify-operation', async () => {
    const { screen, app } = await renderLogin(
      '?redirect=%2Fcompra&reason=expired-during-operation',
    );
    await fillAndSubmit(screen);
    await expect.poll(() => app.router.state.location.pathname).toBe('/compra');
    expect(app.router.state.location.search).toEqual({ notice: 'verify-operation' });
    await expect
      .element(screen.getByText('Confira saldo e extrato antes de tentar de novo'))
      .toBeVisible();
  });

  it('reason=expired (sem operação) não acrescenta notice', async () => {
    const { screen, app } = await renderLogin('?redirect=%2Fcompra&reason=expired');
    await fillAndSubmit(screen);
    await expect.poll(() => app.router.state.location.pathname).toBe('/compra');
    expect(app.router.state.location.search).toEqual({});
  });

  it('campos com autocomplete adequado', async () => {
    const { screen } = await renderLogin();
    await expect.element(screen.getByLabelText('E-mail')).toHaveAttribute('autocomplete', 'email');
    const password = screen.getByLabelText('Senha', { exact: true });
    await expect.element(password).toHaveAttribute('type', 'password');
    await expect.element(password).toHaveAttribute('autocomplete', 'current-password');
  });

  it('formato inválido não envia requisição', async () => {
    const { screen } = await renderLogin();
    await fillAndSubmit(screen, { email: 'ana', password: '' });
    await expect.element(screen.getByText('Informe um e-mail válido')).toBeVisible();
    await expect.element(screen.getByText('Informe sua senha')).toBeVisible();
    expect(countRequests('POST /v1/auth/login')).toBe(0);
  });
});
