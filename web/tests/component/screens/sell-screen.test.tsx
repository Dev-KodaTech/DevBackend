import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { messageFor } from '../../../src/interface/errors/api-error-messages';
import { balance1000, positionForRedemption, quoteAt14h } from '../../msw/fixtures';
import { countRequests, requestLog, scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

// US7 (P2): venda com valor disponível, explicação da liquidação, prévia arredondada para cima
// e resultado oficial da API com o reinvestimento quando houver (FR-034 a FR-039, FR-050 a FR-052).

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const redemptionScenarios = [
  ...scenarios.respondWith('GET /v1/investments', positionForRedemption),
  ...scenarios.respondWith('GET /v1/quotes/current', quoteAt14h),
];

const renderSell = (search = '', options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, {
    session: SESSION,
    initialPath: `/venda${search}`,
    ...options,
    // O primeiro handler que casa vence: os do teste antes dos da Venda.
    scenarios: [...(options.scenarios ?? []), ...redemptionScenarios],
  });

type Screen = Awaited<ReturnType<typeof renderSell>>['screen'];

const amountInput = (screen: Screen) => screen.getByLabelText('Valor (R$)');
const previewButton = (screen: Screen) => screen.getByRole('button', { name: 'Ver prévia' });
const dialog = (screen: Screen) => screen.getByRole('dialog', { name: 'Prévia da venda' });
const confirmButton = (screen: Screen) => dialog(screen).getByRole('button', { name: 'Confirmar' });
const headerBalance = (screen: Screen) => textOf(screen.getByRole('banner').getByRole('status'));
const resultCard = (screen: Screen) =>
  screen.getByRole('main').getByRole('status').filter({ hasText: 'Venda realizada' });
const quoteRequired = (screen: Screen) =>
  screen.getByRole('alert').filter({ hasText: 'Prévia e venda ficam indisponíveis' });
const refreshQuote = (screen: Screen) => {
  (
    screen
      .getByRole('button', { name: 'Atualizar agora', includeHidden: true })
      .element() as HTMLButtonElement
  ).click();
};

const openPreview = async (screen: Screen, amount: string) => {
  await expect.element(previewButton(screen)).toBeEnabled();
  await userEvent.fill(amountInput(screen), amount);
  await userEvent.click(previewButton(screen));
  await expect.element(dialog(screen)).toBeVisible();
};

const sell = async (screen: Screen, amount: string) => {
  await openPreview(screen, amount);
  await userEvent.click(confirmButton(screen));
};

describe('SellScreen', () => {
  it('cenário 1: disponível R$ 700,00 (Σ brutos) e cotação de compra R$ 350.000,00 às 14:00', async () => {
    const { screen } = await renderSell();
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Venda' })).toBeVisible();
    const main = textOf(screen.getByRole('main'));
    await expect.poll(main).toContain('Disponível para resgateR$ 700,00');
    expect(main()).toContain('posição às 14:00');
    await expect.poll(main).toContain('Cotação de compraR$ 350.000,00');
    expect(main()).toContain('às 14:00');
    expect(main()).not.toContain('Cotação de venda');
  });

  it('cenário 1: nova cotação → posição reconsultada e disponível recalculado sem ação', async () => {
    const { screen } = await renderSell();
    const main = textOf(screen.getByRole('main'));
    await expect.poll(main).toContain('Disponível para resgateR$ 700,00');
    const positionCalls = countRequests('GET /v1/investments');

    worker.use(
      ...scenarios.respondWith('GET /v1/investments', {
        ...positionForRedemption,
        investments: [{ ...positionForRedemption.investments[0], currentGrossValue: '410.00' }],
        quote: { buyPrice: '364000.00', quotedAt: '2026-10-30T17:10:00.000Z' },
      }),
      ...scenarios.respondWith('GET /v1/quotes/current', {
        ...quoteAt14h,
        buyPrice: '364000.00',
        quotedAt: '2026-10-30T17:10:00.000Z',
      }),
    );
    refreshQuote(screen);

    await expect.poll(main).toContain('Disponível para resgateR$ 410,00');
    expect(main()).toContain('posição às 14:10');
    expect(countRequests('GET /v1/investments')).toBeGreaterThan(positionCalls);
  });

  it('cenário 2: "100,00" → prévia com 0,00028572 BTC (arredondado para cima) e aviso', async () => {
    const { screen } = await renderSell();
    await openPreview(screen, '100,00');
    const text = textOf(dialog(screen))();
    expect(text).toContain('Valor solicitadoR$ 100,00');
    expect(text).toContain('Cotação de compraR$ 350.000,00 (14:00)');
    expect(text).toContain('0,00028572 BTC (Estimativa, não vinculante)');
    expect(text).toContain('A venda usará a cotação do momento da confirmação');
    expect(countRequests('POST /v1/redemptions')).toBe(0);
  });

  it('cenário 3: explica a regra de liquidação sem indicar investimentos afetados', async () => {
    const { screen } = await renderSell();
    const explanation = screen
      .getByRole('main')
      .getByRole('status')
      .filter({ hasText: 'mais antigos' });
    await expect.element(explanation).toBeVisible();
    const text = textOf(explanation)();
    expect(text).toContain('reinvestido automaticamente com a cotação original');
    expect(text).toContain('As duas operações aparecem no extrato');
    await openPreview(screen, '100,00');
    const preview = textOf(dialog(screen))();
    expect(preview).not.toContain('20/10/2026');
    expect(preview).not.toContain('R$ 400,00');
  });

  it('cenário 4: resultado oficial com reinvestimento e cabeçalho atualizado sem nova consulta', async () => {
    const { screen } = await renderSell('', {
      scenarios: scenarios.respondWith('GET /v1/balance', balance1000),
    });
    await expect.poll(headerBalance(screen)).toContain('R$ 1.000,00');
    const balanceCalls = countRequests('GET /v1/balance');

    await sell(screen, '100,00');

    const result = resultCard(screen);
    await expect.element(result).toBeVisible();
    const text = textOf(result)();
    expect(text).toContain('Valor resgatadoR$ 100,00');
    expect(text).toContain('BTC vendido0,00028572 BTC');
    expect(text).toContain('Cotação usadaR$ 350.000,00');
    expect(text).toContain('Data e hora30/10/2026 14:00');
    expect(text).toContain('Novo saldoR$ 280,00');
    const reinvestment = result.getByRole('region', { name: 'Reinvestimento' });
    await expect.element(reinvestment).toBeVisible();
    const reinvestmentText = textOf(reinvestment)();
    expect(reinvestmentText).toContain('Quantidade de BTC0,00128570 BTC');
    expect(reinvestmentText).toContain('Valor reinvestidoR$ 409,09');
    expect(reinvestmentText).toContain('Cotação originalR$ 318.181,82');
    expect(reinvestmentText).toContain('Data da compra original20/10/2026 10:00');
    await expect.element(dialog(screen)).not.toBeInTheDocument();
    await expect.poll(headerBalance(screen)).toContain('R$ 280,00');
    expect(countRequests('GET /v1/balance')).toBe(balanceCalls);
    expect(requestLog.find((entry) => entry.route === 'POST /v1/redemptions')?.body).toEqual({
      amount: '100.00',
    });
  });

  it('cenário 5: reinvestment null → resultado sem a seção de reinvestimento', async () => {
    const { screen } = await renderSell('', {
      scenarios: scenarios.redemptionWithoutReinvestment(),
    });
    await sell(screen, '100,00');
    await expect.element(resultCard(screen)).toBeVisible();
    expect(textOf(resultCard(screen))()).toContain('Valor resgatadoR$ 100,00');
    expect(textOf(resultCard(screen))()).not.toContain('Reinvestimento');
  });

  it('cenário 6: valor acima do disponível → mensagem específica e dados inalterados', async () => {
    const { screen } = await renderSell('', {
      scenarios: [
        ...scenarios.respondWith('GET /v1/balance', balance1000),
        ...scenarios.redemptionExceeds(),
      ],
    });
    await expect.poll(headerBalance(screen)).toContain('R$ 1.000,00');
    await sell(screen, '700,01');

    await expect
      .element(
        screen
          .getByRole('alert')
          .getByText(messageFor({ kind: 'RedemptionExceedsAvailable' }, 'sell')),
      )
      .toBeVisible();
    await expect.element(dialog(screen)).not.toBeInTheDocument();
    expect(headerBalance(screen)()).toContain('R$ 1.000,00');
    expect(textOf(screen.getByRole('main'))()).toContain('Disponível para resgateR$ 700,00');
    expect(resultCard(screen).all()).toHaveLength(0);
  });

  it('InvalidAmount da API → mensagem junto ao campo', async () => {
    const { screen } = await renderSell('', {
      scenarios: scenarios.invalidAmount('POST /v1/redemptions'),
    });
    await sell(screen, '0,01');
    await expect
      .element(amountInput(screen))
      .toHaveAccessibleDescription(messageFor({ kind: 'InvalidAmount' }, 'sell'));
    await expect.element(amountInput(screen)).toHaveAttribute('aria-invalid', 'true');
  });

  it('cenário 7: sem investimentos → mensagem, atalho para a Compra e formulário indisponível', async () => {
    const { screen } = await renderSell('', { scenarios: scenarios.emptyPositions() });
    await expect
      .element(screen.getByText('Você não tem investimentos para resgatar'))
      .toBeVisible();
    await expect
      .element(screen.getByRole('main').getByRole('link', { name: 'Comprar bitcoin' }))
      .toHaveAttribute('href', '/compra');
    await expect.element(amountInput(screen)).toBeDisabled();
    await expect.element(previewButton(screen)).toBeDisabled();
  });

  it('cenário 8: cotação indisponível → prévia indisponível com tentar de novo; volta ao normal', async () => {
    const { screen } = await renderSell('', { scenarios: scenarios.quoteUnavailable() });
    await expect.element(quoteRequired(screen)).toBeVisible();
    await expect.element(previewButton(screen)).toBeDisabled();

    worker.resetHandlers();
    worker.use(...redemptionScenarios);
    await userEvent.click(
      quoteRequired(screen).getByRole('button', { name: 'Tentar de novo', exact: true }),
    );

    await expect.element(previewButton(screen)).toBeEnabled();
    await expect.element(quoteRequired(screen)).not.toBeInTheDocument();
    await openPreview(screen, '100,00');
  });

  it('cenário 8: cotação desatualizada → disponível mantido com horário da posição e marca, prévia indisponível', async () => {
    const { screen } = await renderSell();
    const main = textOf(screen.getByRole('main'));
    await expect.poll(main).toContain('Disponível para resgateR$ 700,00');
    await expect.element(previewButton(screen)).toBeEnabled();

    worker.use(...scenarios.quoteUnavailable());
    refreshQuote(screen);

    await expect.element(quoteRequired(screen)).toBeVisible();
    expect(main()).toContain('Disponível para resgateR$ 700,00');
    expect(main()).toContain('posição às 14:00');
    expect(main()).toContain('desatualizado');
    await expect.element(previewButton(screen)).toBeDisabled();
    expect(countRequests('POST /v1/redemptions')).toBe(0);
  });

  it('cenário 9: duplo clique em "Confirmar" → exatamente um resgate', async () => {
    const { screen } = await renderSell();
    await openPreview(screen, '100,00');
    worker.use(...scenarios.delay(500));
    await userEvent.dblClick(confirmButton(screen));
    await expect.element(confirmButton(screen)).toBeDisabled();
    await expect.element(resultCard(screen)).toBeVisible();
    expect(countRequests('POST /v1/redemptions')).toBe(1);
  });

  it(
    'sem resposta → orientação de conferir saldo, posição e extrato, sem reenvio',
    { timeout: 30_000 },
    async () => {
      const { screen } = await renderSell('', {
        scenarios: scenarios.neverResponds('POST /v1/redemptions'),
      });
      await sell(screen, '100,00');
      const alert = screen.getByRole('alert');
      await expect
        .element(alert.getByText(messageFor({ kind: 'OutcomeUnknown' }, 'sell')), {
          timeout: 20_000,
        })
        .toBeVisible();
      await expect
        .element(alert.getByRole('link', { name: 'Ver posição' }))
        .toHaveAttribute('href', '/posicao');
      await expect.element(previewButton(screen)).toBeDisabled();
      expect(countRequests('POST /v1/redemptions')).toBe(1);
    },
  );

  it('notice=verify-operation exibe a orientação de conferência', async () => {
    const { screen } = await renderSell('?notice=verify-operation');
    await expect
      .element(screen.getByText('Confira saldo e extrato antes de tentar de novo'))
      .toBeVisible();
  });
});
