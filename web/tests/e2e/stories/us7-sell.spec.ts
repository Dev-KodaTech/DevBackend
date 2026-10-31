import type { NetworkFixture } from '@msw/playwright';
import type { Page } from '@playwright/test';
import { balance1000, CREDENTIALS, positionForRedemption, quoteAt14h } from '../../msw/fixtures';
import { countRequests, resetRequestLog, scenarios } from '../../msw/scenarios';
import { expect, test, useScenario } from '../support/msw';
import { loginViaUi } from '../support/session';

// US7 (P2): venda (cenários 1, 2, 4, 5, 6 e 7).

const balanceStatus = (page: Page) => page.getByRole('banner').getByRole('status');
const main = (page: Page) => page.getByRole('main');
const amountInput = (page: Page) => page.getByLabel('Valor (R$)');
const previewButton = (page: Page) => page.getByRole('button', { name: 'Ver prévia' });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Prévia da venda' });
const confirmButton = (page: Page) => dialog(page).getByRole('button', { name: 'Confirmar' });
const resultCard = (page: Page) =>
  main(page).getByRole('status').filter({ hasText: 'Venda realizada' });
const reinvestment = (page: Page) =>
  resultCard(page).getByRole('region', { name: 'Reinvestimento' });

// Chamadas posteriores a `useScenario` têm precedência: cada teste sobrepõe estes padrões.
const useRedemptionDefaults = (network: NetworkFixture): void => {
  useScenario(
    network,
    scenarios.respondWith('GET /v1/investments', positionForRedemption),
    scenarios.respondWith('GET /v1/quotes/current', quoteAt14h),
  );
};

const openSell = async (page: Page) => {
  await page.goto('/login?redirect=%2Fvenda');
  await loginViaUi(page, CREDENTIALS);
  await expect(page.getByRole('heading', { level: 1, name: 'Venda' })).toBeVisible();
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

test.describe('US7 — Venda', { tag: '@us7' }, () => {
  test('cenários 1, 2 e 4: disponível, prévia arredondada para cima e resultado com reinvestimento', async ({
    page,
    network,
  }) => {
    useRedemptionDefaults(network);
    useScenario(network, scenarios.respondWith('GET /v1/balance', balance1000));
    await openSell(page);

    await expect(main(page)).toContainText('Disponível para resgateR$ 700,00');
    await expect(main(page)).toContainText('Cotação de compraR$ 350.000,00');
    await expect(main(page)).toContainText('às 14:00');
    await expect(main(page)).toContainText('As duas operações aparecem no extrato');
    await expect(balanceStatus(page)).toContainText('R$ 1.000,00');

    await openPreview(page, '100,00');
    await expect(dialog(page)).toContainText('Valor solicitadoR$ 100,00');
    await expect(dialog(page)).toContainText('R$ 350.000,00 (14:00)');
    await expect(dialog(page)).toContainText('0,00028572 BTC');
    await expect(dialog(page)).toContainText('Estimativa, não vinculante');
    await expect(dialog(page)).toContainText('A venda usará a cotação do momento da confirmação');

    await confirmButton(page).click();

    await expect(dialog(page)).toBeHidden();
    await expect(resultCard(page)).toContainText('Valor resgatadoR$ 100,00');
    await expect(resultCard(page)).toContainText('BTC vendido0,00028572 BTC');
    await expect(resultCard(page)).toContainText('Cotação usadaR$ 350.000,00');
    await expect(resultCard(page)).toContainText('30/10/2026 14:00');
    await expect(resultCard(page)).toContainText('Novo saldoR$ 280,00');
    await expect(reinvestment(page)).toContainText('Quantidade de BTC0,00128570 BTC');
    await expect(reinvestment(page)).toContainText('Cotação originalR$ 318.181,82');
    await expect(balanceStatus(page)).toContainText('R$ 280,00');
    expect(countRequests('POST /v1/redemptions')).toBe(1);
  });

  test('cenário 5: resgate sem liquidação parcial → resultado sem reinvestimento', async ({
    page,
    network,
  }) => {
    useRedemptionDefaults(network);
    useScenario(network, scenarios.redemptionWithoutReinvestment());
    await openSell(page);

    await openPreview(page, '100,00');
    await confirmButton(page).click();

    await expect(resultCard(page)).toContainText('Valor resgatadoR$ 100,00');
    await expect(reinvestment(page)).toHaveCount(0);
    await expect(resultCard(page)).not.toContainText('Reinvestimento');
  });

  test('cenário 6: R$ 700,01 com R$ 700,00 disponível → mensagem de valor acima do disponível', async ({
    page,
    network,
  }) => {
    useRedemptionDefaults(network);
    useScenario(
      network,
      scenarios.respondWith('GET /v1/balance', balance1000),
      scenarios.redemptionExceeds(),
    );
    await openSell(page);
    await expect(balanceStatus(page)).toContainText('R$ 1.000,00');

    await openPreview(page, '700,01');
    await confirmButton(page).click();

    await expect(page.getByRole('alert')).toContainText(
      'O valor pedido é maior que o disponível para resgate',
    );
    await expect(main(page)).toContainText('Disponível para resgateR$ 700,00');
    await expect(balanceStatus(page)).toContainText('R$ 1.000,00');
    await expect(resultCard(page)).toHaveCount(0);
  });

  test('cenário 7: sem investimentos → mensagem, atalho para a Compra e formulário indisponível', async ({
    page,
    network,
  }) => {
    useRedemptionDefaults(network);
    useScenario(network, scenarios.emptyPositions());
    await openSell(page);

    await expect(main(page)).toContainText('Você não tem investimentos para resgatar');
    await expect(main(page).getByRole('link', { name: 'Comprar bitcoin' })).toHaveAttribute(
      'href',
      '/compra',
    );
    await expect(amountInput(page)).toBeDisabled();
    await expect(previewButton(page)).toBeDisabled();
    expect(countRequests('POST /v1/redemptions')).toBe(0);
  });
});
