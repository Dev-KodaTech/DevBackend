import type { Page } from '@playwright/test';
import { CREDENTIALS } from '../../msw/fixtures';
import { countRequests, requestLog, resetRequestLog, scenarios } from '../../msw/scenarios';
import { expect, test, useScenario } from '../support/msw';
import { loginViaUi } from '../support/session';
import { expectNoHorizontalScroll, VIEWPORTS } from '../support/viewport';

// US8 (P2): Extrato (cenários 1, 2, 4, 6 e 7), DateField por teclado e deep link.

const CAPTION = 'Movimentações, da mais recente para a mais antiga';
const INVALID_RANGE =
  'Intervalo inválido: a data inicial não pode ser depois da final e o período não pode passar de 366 dias';

const main = (page: Page) => page.getByRole('main');
const tableRows = (page: Page) => page.getByRole('grid', { name: CAPTION }).locator('tbody tr');
const cards = (page: Page) => page.getByRole('list', { name: CAPTION }).getByRole('listitem');
const filterForm = (page: Page) => page.getByRole('search', { name: 'Filtro do extrato' });

const openStatement = async (page: Page, path = '/extrato') => {
  await page.goto(`/login?redirect=${encodeURIComponent('/extrato')}`);
  await loginViaUi(page, CREDENTIALS);
  await expect(page.getByRole('heading', { level: 1, name: 'Extrato' })).toBeVisible();
  if (path !== '/extrato') await page.goto(path);
};

/** Foca o primeiro segmento (dia) pelo teclado e digita `ddmmaaaa`; o foco avança sozinho. */
const typeDate = async (page: Page, label: string, digits: string) => {
  await filterForm(page)
    .getByRole('group', { name: label })
    .getByRole('spinbutton')
    .first()
    .focus();
  await page.keyboard.type(digits);
};

const lastStatementParams = () => {
  const last = requestLog.filter((entry) => entry.route === 'GET /v1/statement').at(-1);
  return last === undefined ? undefined : Object.fromEntries(new URL(last.url).searchParams);
};

test.beforeEach(() => {
  resetRequestLog();
});

test.describe('US8 — Extrato', { tag: '@us8' }, () => {
  test('1280 px — cenários 1 e 2: período padrão e movimentações da mais recente para a mais antiga', async ({
    page,
  }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await openStatement(page);

    await expect(main(page)).toContainText('Período consultado: 01/08/2026 a 30/10/2026');
    await expect(tableRows(page)).toHaveCount(7);
    await expect(tableRows(page).nth(0)).toContainText('Depósito30/10/2026 09:00R$ 70,00');
    await expect(tableRows(page).nth(0)).toContainText('—não se aplica');
    await expect(tableRows(page).nth(1)).toContainText('Reinvestimento');
    await expect(tableRows(page).nth(1)).toContainText('0,00040857 BTCR$ 318.181,82');
    await expect(tableRows(page).nth(2)).toContainText('Resgate');
    await expect(tableRows(page).nth(4)).toContainText('Compra25/10/2026 10:00R$ 240,00');
    await expect(page.getByRole('list', { name: CAPTION })).toBeHidden();
    expect(lastStatementParams()).toStrictEqual({});
  });

  test('360 px — cenário 2: cartões sem rolagem horizontal', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.mobile);
    await openStatement(page);

    await expect(cards(page)).toHaveCount(7);
    await expect(cards(page).nth(0)).toContainText('Depósito');
    await expect(cards(page).nth(0)).toContainText('Quantidade de BTC—não se aplica');
    await expect(cards(page).nth(1)).toContainText('CotaçãoR$ 318.181,82');
    await expect(page.locator('table')).toBeHidden();
    await expectNoHorizontalScroll(page);
  });

  test('cenário 4: data inicial pelo teclado → URL `?from=` e período a partir dela', async ({
    page,
  }) => {
    await openStatement(page);
    await expect(tableRows(page)).toHaveCount(7);

    await typeDate(page, 'Data inicial', '30092026');
    await filterForm(page).getByRole('button', { name: 'Aplicar filtro' }).press('Enter');

    await expect(page).toHaveURL(/\/extrato\?from=2026-09-30$/);
    await expect(main(page)).toContainText('Período consultado: 30/09/2026 a 30/10/2026');
    expect(lastStatementParams()).toStrictEqual({ from: '2026-09-30' });
  });

  test('deep link `/extrato?from=2026-09-30` reaplica o filtro', async ({ page }) => {
    await openStatement(page, '/extrato?from=2026-09-30');

    await expect(main(page)).toContainText('Período consultado: 30/09/2026 a 30/10/2026');
    await expect(filterForm(page).getByRole('group', { name: 'Data inicial' })).toContainText(
      '30/09/2026',
    );
    expect(lastStatementParams()).toStrictEqual({ from: '2026-09-30' });
  });

  test('cenário 6: intervalo inválido → mensagem junto ao filtro e lista anterior visível', async ({
    page,
    network,
  }) => {
    await openStatement(page);
    await expect(tableRows(page)).toHaveCount(7);

    useScenario(network, scenarios.invalidDateRange());
    await typeDate(page, 'Data inicial', '30102026');
    await typeDate(page, 'Data final', '01012026');
    await filterForm(page).getByRole('button', { name: 'Aplicar filtro' }).click();

    await expect(filterForm(page).getByRole('alert')).toHaveText(INVALID_RANGE);
    await expect(main(page)).toContainText('Período consultado: 01/08/2026 a 30/10/2026');
    await expect(tableRows(page)).toHaveCount(7);
  });

  test('cenário 7: data incompleta → erro de formato e nenhuma consulta', async ({ page }) => {
    await openStatement(page);
    await expect(tableRows(page)).toHaveCount(7);
    const before = countRequests('GET /v1/statement');

    await typeDate(page, 'Data inicial', '3009');
    await filterForm(page).getByRole('button', { name: 'Aplicar filtro' }).click();

    await expect(filterForm(page)).toContainText('Informe uma data válida (dd/mm/aaaa)');
    expect(countRequests('GET /v1/statement')).toBe(before);
    await expect(page).toHaveURL(/\/extrato$/);
  });
});
