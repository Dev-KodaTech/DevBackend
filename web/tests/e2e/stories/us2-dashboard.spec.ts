import type { Page } from '@playwright/test';
import { CREDENTIALS } from '../../msw/fixtures';
import { resetRequestLog, scenarios } from '../../msw/scenarios';
import { expect, test, useScenario } from '../support/msw';
import { loginViaUi } from '../support/session';

// US2 (P1): Dashboard com quatro blocos independentes (cenários 1, 3, 4, 6 e 9).

const region = (page: Page, name: string) => page.getByRole('region', { name });

const SUMMARY = 'Resumo da carteira';
const CHART = 'Cotação nas últimas 24 horas';
const VOLUME = 'Volume do dia';
const ENTRIES = 'Últimas movimentações';

const login = async (page: Page) => {
  await page.goto('/login');
  await loginViaUi(page, CREDENTIALS);
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
};

test.beforeEach(() => {
  resetRequestLog();
});

test.describe('US2 — Dashboard', { tag: '@us2' }, () => {
  test('cenário 1: resumo com saldo, investido, bruto, resultado e variação', async ({ page }) => {
    await login(page);
    const summary = region(page, SUMMARY);
    await expect(summary).toContainText('Saldo disponívelR$ 180,00');
    await expect(summary).toContainText('Total investidoR$ 500,00');
    await expect(summary).toContainText('Valor bruto atualR$ 550,00');
    await expect(summary).toContainText('Resultado+R$ 50,00');
    await expect(summary).toContainText('+10,00%');
    await expect(summary).toContainText('alta');
  });

  test('cenário 3: sem investimentos, só o saldo e o convite para a Compra', async ({
    page,
    network,
  }) => {
    useScenario(network, scenarios.emptyPositions());
    await login(page);
    const summary = region(page, SUMMARY);
    await expect(summary).toContainText('Você ainda não tem investimentos');
    await expect(summary).toContainText('R$ 180,00');
    await summary.getByRole('link', { name: 'Comprar bitcoin' }).click();
    await expect(page).toHaveURL(/\/compra$/);
  });

  test('cenário 4: cotação indisponível afeta só os blocos dependentes', async ({
    page,
    network,
  }) => {
    useScenario(network, scenarios.quoteUnavailable());
    await login(page);
    await expect(region(page, SUMMARY).getByRole('alert')).toContainText('Cotação indisponível');
    await expect(region(page, SUMMARY)).toContainText('R$ 180,00');
    await expect(
      region(page, SUMMARY).getByRole('button', { name: 'Tentar de novo: posição' }),
    ).toBeVisible();
    await expect(region(page, CHART).getByRole('alert')).toContainText('Cotação indisponível');
    await expect(region(page, VOLUME)).toContainText('0,00300000 BTC comprados');
    await expect(region(page, ENTRIES)).toContainText('Ver extrato');
    await expect(region(page, VOLUME).getByRole('alert')).toHaveCount(0);
    await expect(region(page, ENTRIES).getByRole('alert')).toHaveCount(0);
  });

  test('cenário 6: as 5 movimentações mais recentes e o atalho para o Extrato', async ({
    page,
  }) => {
    await login(page);
    const items = region(page, ENTRIES).getByRole('listitem');
    await expect(items).toHaveCount(5);
    await expect(items.first()).toContainText('Depósito');
    await expect(items.first()).toContainText('R$ 70,00');
    await expect(items.last()).toContainText('Compra');
    await expect(items.last()).toContainText('R$ 240,00');
    await region(page, ENTRIES).getByRole('link', { name: 'Ver extrato' }).click();
    await expect(page).toHaveURL(/\/extrato$/);
  });

  test('cenário 9: séries de compra e venda, lacunas e alternância por teclado', async ({
    page,
    network,
  }) => {
    useScenario(network, scenarios.historyWithGap());
    await login(page);
    const chart = region(page, CHART);
    await expect(chart.locator('path.recharts-line-curve')).toHaveCount(2);
    await expect(chart).toContainText('compra (linha contínua)');
    await expect(chart).toContainText('venda (linha tracejada)');

    const toTable = chart.getByRole('button', { name: 'Ver como tabela' });
    await toTable.focus();
    await page.keyboard.press('Enter');
    await expect(toTable).toHaveAttribute('aria-pressed', 'true');
    const table = chart.getByLabel('Cotações de compra e de venda nas últimas 24 horas');
    await expect(table.locator('tbody tr')).toHaveCount(141);
    await expect(table).toContainText('Sem registro entre 13:10 e 13:50');

    const toChart = chart.getByRole('button', { name: 'Ver como gráfico' });
    await page.keyboard.press('Shift+Tab');
    await expect(toChart).toBeFocused();
    await page.keyboard.press('Space');
    await expect(toChart).toHaveAttribute('aria-pressed', 'true');
    await expect(chart.locator('path.recharts-line-curve')).toHaveCount(2);
    await expect(toChart).toBeFocused();
  });
});
