import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { AppShell } from '../../../src/interface/components/layout/app-shell';
import { renderWithProviders } from '../support/render';

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const NAV_ITEMS = [
  ['Dashboard', '/'],
  ['Depósito', '/deposito'],
  ['Compra', '/compra'],
  ['Venda', '/venda'],
  ['Posição', '/posicao'],
  ['Extrato', '/extrato'],
  ['Mercado', '/mercado'],
] as const;

const renderShell = () =>
  renderWithProviders(
    <AppShell balance={<span>R$ 180,00</span>}>
      <p>conteúdo da tela</p>
    </AppShell>,
    { session: SESSION, initialPath: '/' },
  );

afterEach(async () => {
  await page.viewport(1280, 800);
});

describe('AppShell — desktop (1280 px)', () => {
  it('nav "Principal" com os 7 links e aria-current no ativo', async () => {
    await page.viewport(1280, 800);
    const { screen } = await renderShell();
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    await expect.element(nav).toBeVisible();
    const links = nav.getByRole('link');
    expect(links.all()).toHaveLength(7);
    for (const [label, href] of NAV_ITEMS) {
      await expect.element(nav.getByRole('link', { name: label })).toHaveAttribute('href', href);
    }
    await expect
      .element(nav.getByRole('link', { name: 'Dashboard' }))
      .toHaveAttribute('aria-current', 'page');
    await expect
      .element(nav.getByRole('link', { name: 'Extrato' }))
      .not.toHaveAttribute('aria-current');
  });

  it('skip link leva o foco ao conteúdo principal', async () => {
    const { screen } = await renderShell();
    await userEvent.keyboard('{Tab}');
    const skip = screen.getByRole('link', { name: 'Ir para o conteúdo' });
    await expect.element(skip).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(screen.getByRole('main')).toHaveFocus();
  });
});

describe('AppShell — celular (360 px)', () => {
  it('saldo e "Sair" visíveis fora do menu, sem rolagem horizontal', async () => {
    await page.viewport(360, 800);
    const { screen } = await renderShell();
    await expect.element(screen.getByText('R$ 180,00')).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Sair' })).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Menu' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Depósito' }).query()).toBeNull();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  });

  it('menu compacto abre por Enter, navega por setas e fecha por Esc', async () => {
    await page.viewport(360, 800);
    const { screen } = await renderShell();
    const trigger = screen.getByRole('button', { name: 'Menu' });
    trigger.element().focus();
    await userEvent.keyboard('{Enter}');
    const menu = screen.getByRole('menu');
    await expect.element(menu).toBeVisible();
    expect(menu.getByRole('menuitem').all()).toHaveLength(7);
    await expect.element(menu.getByRole('menuitem', { name: 'Dashboard' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(menu.getByRole('menuitem', { name: 'Depósito' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
  });
});

describe('proteção de rota', () => {
  it('sem token, rota protegida redireciona para /login?redirect=<pathname>', async () => {
    const { app } = await renderWithProviders(null, { initialPath: '/posicao' });
    await expect.poll(() => app.router.state.location.pathname).toBe('/login');
    expect(app.router.state.location.search).toEqual({ redirect: '/posicao' });
  });

  it('com sessão válida, a rota protegida renderiza dentro do shell', async () => {
    const { screen } = await renderWithProviders(null, {
      session: SESSION,
      initialPath: '/extrato',
    });
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Extrato' })).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Sair' })).toBeVisible();
  });
});
