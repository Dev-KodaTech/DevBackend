import type { Page } from '@playwright/test';
import { balance50, CREDENTIALS } from '../../msw/fixtures';
import { countRequests, resetRequestLog, scenarios } from '../../msw/scenarios';
import { expect, test, useScenario } from '../support/msw';
import { loginViaUi } from '../support/session';

// US3 (P1): depósito simulado (cenários 1, 2, 4 e 6) e aviso após expiração durante a operação.

const balanceStatus = (page: Page) => page.getByRole('banner').getByRole('status');
const amountInput = (page: Page) => page.getByLabel('Valor (R$)');
const confirmButton = (page: Page) => page.getByRole('button', { name: 'Confirmar depósito' });
const resultCard = (page: Page) =>
  page.getByRole('main').getByRole('status').filter({ hasText: 'Depósito realizado' });

const openDeposit = async (page: Page) => {
  await page.goto('/login?redirect=%2Fdeposito');
  await loginViaUi(page, CREDENTIALS);
  await expect(page.getByRole('heading', { level: 1, name: 'Depósito' })).toBeVisible();
};

test.beforeEach(() => {
  resetRequestLog();
});

test.describe('US3 — Depósito', { tag: '@us3' }, () => {
  test('cenário 1: R$ 1.234,56 sobre R$ 50,00 → novo saldo da API no resultado e no cabeçalho', async ({
    page,
    network,
  }) => {
    useScenario(network, scenarios.respondWith('GET /v1/balance', balance50));
    await openDeposit(page);
    await expect(balanceStatus(page)).toContainText('R$ 50,00');

    await amountInput(page).fill('1.234,56');
    await confirmButton(page).click();

    await expect(resultCard(page)).toContainText('R$ 1.234,56');
    await expect(resultCard(page)).toContainText('R$ 1.284,56');
    await expect(resultCard(page)).toContainText('Um e-mail de confirmação será enviado');
    await expect(balanceStatus(page)).toContainText('R$ 1.284,56');
  });

  test('cenário 2: valores inválidos ficam junto ao campo e não enviam o depósito', async ({
    page,
  }) => {
    await openDeposit(page);
    for (const [amount, message] of [
      ['10,005', 'Use no máximo 2 casas decimais'],
      ['0', 'Informe um valor maior que zero'],
      ['-5', 'Use o formato 1.234,56'],
      ['', 'Informe um valor'],
    ] as const) {
      await amountInput(page).fill(amount);
      await confirmButton(page).click();
      await expect(amountInput(page)).toHaveAccessibleDescription(message);
      await expect(amountInput(page)).toHaveValue(amount);
    }
    expect(countRequests('POST /v1/deposits')).toBe(0);
  });

  test('cenário 4: duplo clique em "Confirmar" → exatamente um depósito', async ({
    page,
    network,
  }) => {
    await openDeposit(page);
    useScenario(network, scenarios.delay(500));
    await amountInput(page).fill('1.234,56');
    await confirmButton(page).dblclick();
    await expect(confirmButton(page)).toBeDisabled();
    await expect(resultCard(page)).toBeVisible();
    expect(countRequests('POST /v1/deposits')).toBe(1);
  });

  test('cenário 6: aviso visível de depósito simulado', async ({ page }) => {
    await openDeposit(page);
    await expect(
      page.getByText('Depósito simulado: nenhum dinheiro real é movimentado'),
    ).toBeVisible();
  });

  test('sessão expira durante o depósito → login → aviso de conferir saldo e extrato', async ({
    page,
    network,
  }) => {
    await page.goto('/login');
    await page.evaluate(() => {
      sessionStorage.setItem(
        'session',
        JSON.stringify({ token: 'token-de-teste', expiresAt: Date.now() + 3_000 }),
      );
    });
    await page.goto('/deposito');
    await expect(page.getByRole('heading', { level: 1, name: 'Depósito' })).toBeVisible();
    useScenario(network, scenarios.neverResponds('POST /v1/deposits'));

    await amountInput(page).fill('1.234,56');
    await confirmButton(page).click();

    await expect(page).toHaveURL(/\/login\?.*reason=expired-during-operation/, { timeout: 6_000 });
    // A URL muda antes de a tela de Login montar (rota lazy): sincroniza pelo título e
    // procura o aviso só no conteúdo, nunca nos `status` da tela anterior.
    await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      'Sua sessão expirou durante uma operação. Entre novamente para continuar.',
    );
    await loginViaUi(page, CREDENTIALS);

    await expect(page).toHaveURL(/\/deposito\?notice=verify-operation$/);
    await expect(page.getByText('Confira saldo e extrato antes de tentar de novo')).toBeVisible();
    expect(countRequests('POST /v1/deposits')).toBe(1);
  });
});
