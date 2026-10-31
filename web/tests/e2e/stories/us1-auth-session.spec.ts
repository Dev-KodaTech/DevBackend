import { CREDENTIALS } from '../../msw/fixtures';
import { resetRequestLog, scenarios } from '../../msw/scenarios';
import { expect, test, useScenario } from '../support/msw';
import { loginViaUi } from '../support/session';

// US1 (P1): cadastro, login, proteção de rota e expiração, contra o build servido pelo nginx.

test.beforeEach(() => {
  resetRequestLog();
});

test.describe('US1 — cadastro, login e sessão', { tag: '@us1' }, () => {
  test('cadastro leva ao Dashboard já autenticado', async ({ page }) => {
    await page.goto('/cadastro');
    await page.getByLabel('Nome').fill(CREDENTIALS.name);
    await page.getByLabel('E-mail').fill(CREDENTIALS.email);
    await page.getByLabel('Senha', { exact: true }).fill(CREDENTIALS.password);
    await page.getByLabel('Confirme a senha').fill(CREDENTIALS.password);
    await page.getByRole('button', { name: 'Criar conta' }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await expect(page).toHaveTitle('Dashboard · Bitcoins');
  });

  test('credenciais inválidas → mensagem única', async ({ page, network }) => {
    useScenario(network, scenarios.invalidCredentials());
    await page.goto('/login');
    await loginViaUi(page, { email: 'naoexiste@example.com', password: 'qualquer' });

    await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos');
    await expect(page.getByRole('alert')).toHaveCount(1);
    await expect(page).toHaveURL(/\/login$/);
  });

  test('rota protegida sem sessão → Login → volta à tela pedida', async ({ page }) => {
    await page.goto('/posicao');
    await expect(page).toHaveURL(/\/login\?redirect=%2Fposicao$/);

    await loginViaUi(page, CREDENTIALS);

    await expect(page).toHaveURL(/\/posicao$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Posição' })).toBeVisible();
  });

  test('expiração → aviso e Login → após entrar volta à tela de origem', async ({ page }) => {
    await page.goto('/login');
    await page.evaluate(() => {
      sessionStorage.setItem(
        'session',
        JSON.stringify({ token: 'token-de-teste', expiresAt: Date.now() + 2_000 }),
      );
    });
    await page.goto('/extrato');
    await expect(page.getByRole('heading', { level: 1, name: 'Extrato' })).toBeVisible();

    await expect(page).toHaveURL(/\/login\?.*reason=expired/, { timeout: 5_000 });
    expect(new URL(page.url()).searchParams.get('redirect')).toBe('/extrato');
    // A URL muda antes de a tela de Login montar (rota lazy): sincroniza pelo título e
    // procura o aviso só no conteúdo, nunca nos `status` da tela anterior.
    await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      'Sua sessão expirou. Entre novamente para continuar.',
    );

    await loginViaUi(page, CREDENTIALS);

    await expect(page).toHaveURL(/\/extrato$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Extrato' })).toBeVisible();
  });
});
