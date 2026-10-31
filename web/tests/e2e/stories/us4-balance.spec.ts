import type { Page } from '@playwright/test';
import { CREDENTIALS } from '../../msw/fixtures';
import { countRequests, resetRequestLog, scenarios } from '../../msw/scenarios';
import { expect, test, useScenario } from '../support/msw';
import { loginViaUi } from '../support/session';
import { expectNoHorizontalScroll, VIEWPORTS } from '../support/viewport';

// US4 (P1): saldo sempre visível no cabeçalho, reconsultado a cada navegação (FR-013, FR-014).

const balanceStatus = (page: Page) => page.getByRole('banner').getByRole('status');

const goTo = async (page: Page, label: string, path: RegExp) => {
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: label })
    .click();
  await expect(page).toHaveURL(path);
  await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
};

test.beforeEach(async ({ page }) => {
  resetRequestLog();
  await page.goto('/login');
  await loginViaUi(page, CREDENTIALS);
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
});

test.describe('US4 — saldo sempre visível', { tag: '@us4' }, () => {
  test('cabeçalho mostra o saldo em /, /extrato e /mercado e reconsulta a cada navegação', async ({
    page,
  }) => {
    await expect(balanceStatus(page)).toContainText('R$ 180,00');
    const onDashboard = countRequests('GET /v1/balance');
    expect(onDashboard).toBeGreaterThanOrEqual(1);

    await goTo(page, 'Extrato', /\/extrato$/);
    await expect(balanceStatus(page)).toContainText('R$ 180,00');
    await expect.poll(() => countRequests('GET /v1/balance')).toBeGreaterThan(onDashboard);
    const onStatement = countRequests('GET /v1/balance');

    await goTo(page, 'Mercado', /\/mercado$/);
    await expect(balanceStatus(page)).toContainText('R$ 180,00');
    await expect.poll(() => countRequests('GET /v1/balance')).toBeGreaterThan(onStatement);
  });

  test('falha na consulta mostra "desatualizado" e nunca o valor antigo como atual', async ({
    page,
    network,
  }) => {
    await expect(balanceStatus(page)).toContainText('R$ 180,00');
    useScenario(network, scenarios.balanceNetworkError());

    await goTo(page, 'Extrato', /\/extrato$/);

    await expect(balanceStatus(page)).toContainText('desatualizado (último: R$ 180,00)');
    await expect(
      page.getByRole('banner').getByRole('button', { name: 'Tentar de novo: saldo' }),
    ).toBeVisible();
  });

  test('em 360 px saldo e "Sair" ficam visíveis sem rolagem horizontal', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.mobile);
    await expect(balanceStatus(page)).toContainText('R$ 180,00');
    await expect(balanceStatus(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});
