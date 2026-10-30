import type { Page } from '@playwright/test';
import {
  balance1000,
  balance180,
  CREDENTIALS,
  loginSuccess,
  OTHER_CREDENTIALS,
} from '../msw/fixtures';
import { json, route } from '../msw/route';
import { resetRequestLog } from '../msw/scenarios';
import { expect, test } from './support/msw';
import { expectAnonymous, loginViaUi } from './support/session';

// SC-009: depois de "Sair", nenhuma tela autenticada nem dado da conta anterior fica acessível.

const OTHER_TOKEN = 'token-da-outra-conta';

/** Cada conta recebe o próprio token, e o saldo depende do token apresentado. */
const perAccountHandlers = [
  route('POST /v1/auth/login', ({ body }) =>
    json(
      (body as { email?: string } | undefined)?.email === OTHER_CREDENTIALS.email
        ? { ...loginSuccess, accessToken: OTHER_TOKEN }
        : loginSuccess,
    ),
  ),
  route('GET /v1/balance', ({ request }) =>
    json(
      request.headers.get('Authorization') === `Bearer ${OTHER_TOKEN}` ? balance1000 : balance180,
    ),
  ),
];

const storedToken = (page: Page) =>
  page.evaluate(() => {
    const raw = sessionStorage.getItem('session');
    return raw === null ? null : (JSON.parse(raw) as { token: string }).token;
  });

const logout = async (page: Page) => {
  await page.getByRole('button', { name: 'Sair' }).click();
  await expectAnonymous(page);
};

test.beforeEach(() => {
  resetRequestLog();
});

test.describe('encerramento da sessão', { tag: '@session' }, () => {
  test('após Sair, sessionStorage vazio e "voltar" permanece no Login', async ({ page }) => {
    await page.goto('/login');
    await loginViaUi(page, CREDENTIALS);
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await page.getByRole('link', { name: 'Extrato' }).first().click();
    await expect(page).toHaveURL(/\/extrato$/);

    await logout(page);
    await page.goBack();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('button', { name: 'Sair' })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Extrato' })).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('session'))).toBeNull();
  });

  test('segunda aba aberta antes do logout vai ao Login ao interagir', async ({
    page,
    context,
  }) => {
    await page.goto('/login');
    await loginViaUi(page, CREDENTIALS);
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

    // Abas abertas a partir da primeira herdam o sessionStorage (como "abrir em nova aba").
    const [secondTab] = await Promise.all([
      context.waitForEvent('page'),
      page.evaluate(() => window.open('/extrato', '_blank')),
    ]);
    await expect(secondTab.getByRole('heading', { level: 1, name: 'Extrato' })).toBeVisible();

    await logout(page);

    // Voltar à aba já basta: o aviso de logout chega pelo BroadcastChannel('session').
    await secondTab.bringToFront();
    await expectAnonymous(secondTab);
    await expect(secondTab.getByRole('button', { name: 'Sair' })).toHaveCount(0);
    await expect(secondTab.getByText('R$ 180,00')).toHaveCount(0);
  });

  test('novo login com outra conta não mostra dado algum da anterior', async ({
    page,
    network,
  }) => {
    network.use(...perAccountHandlers);
    await page.goto('/login');
    await loginViaUi(page, CREDENTIALS);
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

    await logout(page);
    await loginViaUi(page, OTHER_CREDENTIALS);

    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    expect(await storedToken(page)).toBe(OTHER_TOKEN);
    await expect(page.getByText('R$ 180,00')).toHaveCount(0);
  });
});
