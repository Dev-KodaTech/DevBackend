import type { Page } from '@playwright/test';
import { resetRequestLog } from '../msw/scenarios';
import { expectNoAxeViolations } from './support/a11y';
import { expect, test } from './support/msw';
import { expectNoHorizontalScroll, VIEWPORTS } from './support/viewport';

// SC-006 e SC-007: as 9 telas × 360 px e 1280 px, com fixtures padrão do MSW. As telas
// protegidas recebem uma sessão semeada no sessionStorage antes do carregamento.

interface Screen {
  readonly path: string;
  readonly title: string;
  readonly protected: boolean;
}

const SCREENS: readonly Screen[] = [
  { path: '/login', title: 'Entrar', protected: false },
  { path: '/cadastro', title: 'Criar conta', protected: false },
  { path: '/', title: 'Dashboard', protected: true },
  { path: '/deposito', title: 'Depósito', protected: true },
  { path: '/compra', title: 'Compra', protected: true },
  { path: '/venda', title: 'Venda', protected: true },
  { path: '/posicao', title: 'Posição', protected: true },
  { path: '/extrato', title: 'Extrato', protected: true },
  { path: '/mercado', title: 'Mercado', protected: true },
];

const CHART = 'Cotação nas últimas 24 horas';

const screenAt = (path: string): Screen => {
  const screen = SCREENS.find((candidate) => candidate.path === path);
  if (!screen) throw new Error(`tela desconhecida: ${path}`);
  return screen;
};

const seedSession = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      'session',
      JSON.stringify({ token: 'token-de-teste', expiresAt: Date.now() + 30 * 60_000 }),
    );
  });
};

const openScreen = async (page: Page, { path, title, protected: isProtected }: Screen) => {
  if (isProtected) await seedSession(page);
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await page.waitForLoadState('networkidle');
};

const expectAccessible = async (page: Page): Promise<void> => {
  await expectNoAxeViolations(page);
  await expectNoHorizontalScroll(page);
};

const openPreview = async (page: Page, dialogName: string, amount: string) => {
  const previewButton = page.getByRole('button', { name: 'Ver prévia' });
  await expect(previewButton).toBeEnabled();
  await page.getByLabel('Valor (R$)').fill(amount);
  await previewButton.click();
  await expect(page.getByRole('dialog', { name: dialogName })).toBeVisible();
};

const showChartAsTable = async (page: Page) => {
  const chart = page.getByRole('region', { name: CHART });
  await chart.getByRole('button', { name: 'Ver como tabela' }).click();
  await expect(
    chart.getByLabel('Cotações de compra e de venda nas últimas 24 horas'),
  ).toBeVisible();
};

test.beforeEach(() => {
  resetRequestLog();
});

for (const [viewportName, viewport] of Object.entries(VIEWPORTS)) {
  test.describe(`acessibilidade em ${viewport.width} px`, { tag: '@a11y' }, () => {
    test.use({ viewport });

    for (const screen of SCREENS) {
      test(`${screen.title} (${viewportName})`, async ({ page }) => {
        await openScreen(page, screen);
        await expectAccessible(page);
      });
    }

    test(`Compra com a prévia aberta (${viewportName})`, async ({ page }) => {
      await openScreen(page, screenAt('/compra'));
      await openPreview(page, 'Prévia da compra', '100,00');
      await expectAccessible(page);
    });

    test(`Venda com a prévia aberta (${viewportName})`, async ({ page }) => {
      await openScreen(page, screenAt('/venda'));
      await openPreview(page, 'Prévia da venda', '100,00');
      await expectAccessible(page);
    });

    test(`Dashboard com a tabela do gráfico (${viewportName})`, async ({ page }) => {
      await openScreen(page, screenAt('/'));
      await showChartAsTable(page);
      await expectAccessible(page);
    });

    test(`Mercado com a tabela do gráfico (${viewportName})`, async ({ page }) => {
      await openScreen(page, screenAt('/mercado'));
      await showChartAsTable(page);
      await expectAccessible(page);
    });
  });
}
