import type { Page } from '@playwright/test';
import { balance100, balance1000, CREDENTIALS } from '../../msw/fixtures';
import { countRequests, resetRequestLog, scenarios } from '../../msw/scenarios';
import { expect, test, useScenario } from '../support/msw';
import { loginViaUi } from '../support/session';

// US5 (P1): compra (cenários 1, 3, 6, 8 e 9) e US1 cenário 12 (expiração com a prévia aberta).

const balanceStatus = (page: Page) => page.getByRole('banner').getByRole('status');
const amountInput = (page: Page) => page.getByLabel('Valor (R$)');
const previewButton = (page: Page) => page.getByRole('button', { name: 'Ver prévia' });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Prévia da compra' });
const confirmButton = (page: Page) => dialog(page).getByRole('button', { name: 'Confirmar' });
const resultCard = (page: Page) =>
  page.getByRole('main').getByRole('status').filter({ hasText: 'Compra realizada' });
const quoteRequired = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'Prévia e compra ficam indisponíveis' });

const openBuy = async (page: Page) => {
  await page.goto('/login?redirect=%2Fcompra');
  await loginViaUi(page, CREDENTIALS);
  await expect(page.getByRole('heading', { level: 1, name: 'Compra' })).toBeVisible();
};

const openPreview = async (page: Page, amount: string) => {
  await expect(previewButton(page)).toBeEnabled();
  await amountInput(page).fill(amount);
  await previewButton(page).click();
  await expect(dialog(page)).toBeVisible();
};

test.beforeEach(() => {
  resetRequestLog();
});

test.describe('US5 — Compra', { tag: '@us5' }, () => {
  test('cenários 1 e 3: prévia de R$ 500,00 → confirmar → resultado oficial e saldo do cabeçalho', async ({
    page,
    network,
  }) => {
    useScenario(network, scenarios.respondWith('GET /v1/balance', balance1000));
    await openBuy(page);
    await expect(balanceStatus(page)).toContainText('R$ 1.000,00');

    await openPreview(page, '500,00');
    await expect(dialog(page)).toContainText('R$ 500.000,00 (13:10)');
    await expect(dialog(page)).toContainText('0,00100000 BTC');
    await expect(dialog(page)).toContainText('Estimativa, não vinculante');
    await expect(dialog(page)).toContainText(
      'A compra usará a cotação do momento da confirmação; o resultado pode diferir levemente',
    );

    await confirmButton(page).click();

    await expect(dialog(page)).toBeHidden();
    await expect(resultCard(page)).toContainText('Valor investidoR$ 500,00');
    await expect(resultCard(page)).toContainText('BTC comprado0,00100000 BTC');
    await expect(resultCard(page)).toContainText('Cotação usadaR$ 500.000,00');
    await expect(resultCard(page)).toContainText('30/10/2026 13:10');
    await expect(resultCard(page)).toContainText('Novo saldoR$ 500,00');
    await expect(balanceStatus(page)).toContainText('R$ 500,00');
  });

  test('cenário 6: R$ 100,01 com saldo de R$ 100,00 → saldo insuficiente e cabeçalho inalterado', async ({
    page,
    network,
  }) => {
    useScenario(
      network,
      scenarios.respondWith('GET /v1/balance', balance100),
      scenarios.insufficientBalance(),
    );
    await openBuy(page);
    await expect(balanceStatus(page)).toContainText('R$ 100,00');

    await openPreview(page, '100,01');
    await confirmButton(page).click();

    await expect(page.getByRole('alert')).toContainText('Saldo insuficiente para esta compra');
    await expect(balanceStatus(page)).toContainText('R$ 100,00');
    await expect(resultCard(page)).toHaveCount(0);
  });

  test('cenário 8: cotação indisponível → prévia indisponível; volta após tentar de novo', async ({
    page,
    network,
  }) => {
    useScenario(network, scenarios.quoteUnavailable());
    await openBuy(page);

    await expect(quoteRequired(page)).toBeVisible();
    await expect(previewButton(page)).toBeDisabled();

    network.resetHandlers();
    await quoteRequired(page).getByRole('button', { name: 'Tentar de novo', exact: true }).click();

    await expect(quoteRequired(page)).toBeHidden();
    await openPreview(page, '500,00');
  });

  test('cenário 9: duplo clique em "Confirmar" → exatamente uma compra', async ({
    page,
    network,
  }) => {
    await openBuy(page);
    await openPreview(page, '500,00');
    useScenario(network, scenarios.delay(500));

    await confirmButton(page).dblclick();

    await expect(resultCard(page)).toBeVisible();
    expect(countRequests('POST /v1/purchases')).toBe(1);
  });

  test('US1 cenário 12: sessão expira com a prévia aberta → login, sem compra, campo vazio', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.evaluate(() => {
      sessionStorage.setItem(
        'session',
        JSON.stringify({ token: 'token-de-teste', expiresAt: Date.now() + 5_000 }),
      );
    });
    await page.goto('/compra');
    await openPreview(page, '500,00');

    await expect(page).toHaveURL(/\/login\?reason=expired&redirect=%2Fcompra$/, {
      timeout: 8_000,
    });
    await expect(dialog(page)).toBeHidden();
    expect(countRequests('POST /v1/purchases')).toBe(0);

    await loginViaUi(page, CREDENTIALS);
    await expect(page).toHaveURL(/\/compra$/);
    await expect(amountInput(page)).toHaveValue('');
    expect(countRequests('POST /v1/purchases')).toBe(0);
  });
});
