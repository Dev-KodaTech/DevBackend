import type { Page } from '@playwright/test';
import { CREDENTIALS } from '../../msw/fixtures';
import { resetRequestLog, scenarios } from '../../msw/scenarios';
import { expect, test, useScenario } from '../support/msw';
import { loginViaUi } from '../support/session';
import { expectNoHorizontalScroll, VIEWPORTS } from '../support/viewport';

// US9 (P3): Mercado (cenários 2, 3, 4 e 7) — leitura dos pontos por mouse, toque e teclado.

const QUOTE = 'Cotação atual';
const CHART = 'Cotação nas últimas 24 horas';
const VOLUME = 'Volume do dia';
const TABLE = 'Cotações de compra e de venda nas últimas 24 horas';

const region = (page: Page, name: string) => page.getByRole('region', { name });
const surface = (page: Page) =>
  region(page, CHART).getByRole('img', { name: /cotações de compra .* e de venda/ });
const tooltip = (page: Page) => region(page, CHART).locator('.recharts-tooltip-wrapper');
const curves = (page: Page) => region(page, CHART).locator('path.recharts-line-curve');

const openMarket = async (page: Page) => {
  await page.goto('/login?redirect=%2Fmercado');
  await loginViaUi(page, CREDENTIALS);
  await expect(page.getByRole('heading', { level: 1, name: 'Mercado' })).toBeVisible();
  await expect(curves(page)).toHaveCount(2);
};

test.beforeEach(() => {
  resetRequestLog();
});

test.describe('US9 — Mercado', { tag: '@us9' }, () => {
  test('cenário 2: teclado — Tab até o gráfico e setas atualizam o tooltip', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await openMarket(page);
    // O clique em "Entrar" deixa o cursor parado; se ele cair sobre o gráfico, o hover do Recharts
    // vence o foco e o tooltip mostra o ponto do mouse. Este cenário é só de teclado.
    await page.mouse.move(0, 0);

    await region(page, CHART).getByRole('button', { name: 'Ver como tabela' }).focus();
    await page.keyboard.press('Tab');
    await expect(surface(page)).toBeFocused();

    // O foco ativa o primeiro ponto; as setas percorrem os demais.
    await expect(tooltip(page)).toContainText('13:20');
    await expect(tooltip(page)).toContainText('Compra: R$ 350.000,00');
    await expect(tooltip(page)).toContainText('Venda: R$ 500.000,00');

    await page.keyboard.press('ArrowRight');
    await expect(tooltip(page)).toContainText('13:30');
    await expect(tooltip(page)).toContainText('Compra: R$ 350.010,00');
    await expect(tooltip(page)).toContainText('Venda: R$ 500.010,00');

    await page.keyboard.press('ArrowLeft');
    await expect(tooltip(page)).toContainText('13:20');
  });

  test('cenário 2: mouse — hover mostra horário, compra e venda do ponto', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await openMarket(page);

    await surface(page).hover();
    await expect(tooltip(page)).toContainText(/^\d{2}:\d{2}/);
    await expect(tooltip(page)).toContainText(/Compra: R\$ 35\d\.\d{3},\d{2}/);
    await expect(tooltip(page)).toContainText(/Venda: R\$ 50\d\.\d{3},\d{2}/);
  });

  test('cenários 3 e 4: lacuna nas duas séries; tabela com 140 linhas e volta com o foco', async ({
    page,
    network,
  }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    useScenario(network, scenarios.historyWithGap());
    await openMarket(page);
    const chart = region(page, CHART);
    for (const curve of await curves(page).all()) {
      expect(((await curve.getAttribute('d')) ?? '').split('M')).toHaveLength(3);
    }

    const toTable = chart.getByRole('button', { name: 'Ver como tabela' });
    await toTable.focus();
    await page.keyboard.press('Enter');
    await expect(toTable).toHaveAttribute('aria-pressed', 'true');
    const table = chart.getByLabel(TABLE);
    await expect(table.locator('tbody tr')).toHaveCount(141);
    await expect(table.locator('tbody tr', { hasText: /^\d{2}:\d{2} de/ })).toHaveCount(140);
    await expect(table).toContainText('Sem registro entre 13:10 e 13:50');

    const toChart = chart.getByRole('button', { name: 'Ver como gráfico' });
    await page.keyboard.press('Shift+Tab');
    await expect(toChart).toBeFocused();
    await page.keyboard.press('Space');
    await expect(toChart).toHaveAttribute('aria-pressed', 'true');
    await expect(curves(page)).toHaveCount(2);
    await expect(toChart).toBeFocused();
  });

  test('cenário 7: cotação indisponível afeta só o bloco de cotação', async ({ page, network }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    useScenario(network, scenarios.quoteUnavailable());
    await openMarket(page);
    await expect(region(page, QUOTE).getByRole('alert')).toContainText('Cotação indisponível');
    await expect(
      region(page, QUOTE).getByRole('button', { name: 'Tentar de novo: cotação' }),
    ).toBeVisible();
    await expect(region(page, VOLUME)).toContainText('0,00300000 BTC comprados');
    await expect(region(page, CHART).getByRole('alert')).toHaveCount(0);
    await expect(region(page, VOLUME).getByRole('alert')).toHaveCount(0);
  });
});

test.describe('US9 — Mercado (toque)', { tag: '@us9' }, () => {
  test.use({ hasTouch: true, viewport: VIEWPORTS.mobile });

  test('cenário 2: toque — tap no gráfico mostra horário, compra e venda', async ({ page }) => {
    await openMarket(page);
    await expectNoHorizontalScroll(page);

    await surface(page).scrollIntoViewIfNeeded();
    const box = await surface(page).boundingBox();
    if (box === null) throw new Error('gráfico sem caixa');
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(tooltip(page)).toContainText(/^\d{2}:\d{2}/);
    await expect(tooltip(page)).toContainText(/Compra: R\$ 35\d\.\d{3},\d{2}/);
    await expect(tooltip(page)).toContainText(/Venda: R\$ 50\d\.\d{3},\d{2}/);
  });
});
