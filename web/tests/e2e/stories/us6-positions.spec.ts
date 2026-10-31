import type { Page } from '@playwright/test';
import { CREDENTIALS, positionAB, positionAllDirections } from '../../msw/fixtures';
import { resetRequestLog, scenarios } from '../../msw/scenarios';
import { expect, test, useScenario } from '../support/msw';
import { loginViaUi } from '../support/session';
import { expectNoHorizontalScroll, VIEWPORTS } from '../support/viewport';

// US6 (P2): Posição (cenários 1, 2, 3 e 5) em 1280 px (tabela) e 360 px (cartões).

const CAPTION = 'Investimentos ativos, do mais antigo para o mais recente';

const tableRows = (page: Page) => page.getByRole('grid', { name: CAPTION }).locator('tbody tr');
const cards = (page: Page) => page.getByRole('list', { name: CAPTION }).getByRole('listitem');
const totals = (page: Page) => page.getByRole('region', { name: 'Totais da posição' });

const openPositions = async (page: Page) => {
  await page.goto('/login?redirect=%2Fposicao');
  await loginViaUi(page, CREDENTIALS);
  await expect(page.getByRole('heading', { level: 1, name: 'Posição' })).toBeVisible();
};

test.beforeEach(() => {
  resetRequestLog();
});

test.describe('US6 — Posição', { tag: '@us6' }, () => {
  test('1280 px — cenários 1 e 3: tabela FIFO com os valores da API e totais', async ({
    page,
    network,
  }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    useScenario(network, scenarios.respondWith('GET /v1/investments', positionAB));
    await openPositions(page);

    await expect(tableRows(page)).toHaveCount(2);
    await expect(tableRows(page).first()).toContainText('20/10/2026');
    await expect(tableRows(page).first()).toContainText('R$ 318.181,82');
    await expect(tableRows(page).first()).toContainText('R$ 550,00');
    await expect(tableRows(page).last()).toContainText('25/10/2026');
    await expect(tableRows(page).last()).toContainText('0,00085714 BTC');
    await expect(page.getByRole('list', { name: CAPTION })).toBeHidden();

    await expect(totals(page)).toContainText('Total investidoR$ 740,00');
    await expect(totals(page)).toContainText('Valor bruto atualR$ 850,00');
    await expect(totals(page)).toContainText('Resultado+R$ 110,00');
  });

  test('1280 px — cenário 2: direção por sinal e texto', async ({ page, network }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    useScenario(network, scenarios.respondWith('GET /v1/investments', positionAllDirections));
    await openPositions(page);

    await expect(tableRows(page).nth(0)).toContainText('+10,00%alta');
    await expect(tableRows(page).nth(1)).toContainText('−1,00%queda');
    await expect(tableRows(page).nth(2)).toContainText('0,00%estável');
  });

  test('360 px — cenários 1, 2 e 3: cartões FIFO, direção e totais sem rolagem horizontal', async ({
    page,
    network,
  }) => {
    await page.setViewportSize(VIEWPORTS.mobile);
    useScenario(network, scenarios.respondWith('GET /v1/investments', positionAllDirections));
    await openPositions(page);

    await expect(cards(page)).toHaveCount(3);
    await expect(cards(page).nth(0)).toContainText('20/10/2026');
    await expect(cards(page).nth(0)).toContainText('+10,00%alta');
    await expect(cards(page).nth(1)).toContainText('25/10/2026');
    await expect(cards(page).nth(1)).toContainText('−1,00%queda');
    await expect(cards(page).nth(2)).toContainText('0,00%estável');
    await expect(page.locator('table')).toBeHidden();

    await expect(totals(page)).toContainText('Total investidoR$ 840,00');
    await expect(totals(page)).toContainText('Valor bruto atualR$ 950,00');
    await expect(totals(page)).toContainText('Resultado+R$ 110,00');
    await expectNoHorizontalScroll(page);
  });

  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    test(`${String(viewport.width)} px — cenário 5: sem investimentos, mensagem e atalho para a Compra (${label})`, async ({
      page,
      network,
    }) => {
      await page.setViewportSize(viewport);
      useScenario(network, scenarios.emptyPositions());
      await openPositions(page);

      const main = page.getByRole('main');
      await expect(main).toContainText('Você ainda não tem investimentos');
      await main.getByRole('link', { name: 'Comprar bitcoin' }).click();
      await expect(page).toHaveURL(/\/compra$/);
    });
  }
});
