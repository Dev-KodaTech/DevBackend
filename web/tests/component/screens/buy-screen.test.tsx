import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { messageFor } from '../../../src/interface/errors/api-error-messages';
import { balance100, balance1000, balanceZero, quoteCurrent } from '../../msw/fixtures';
import { countRequests, requestLog, scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

// US5 (P1): compra com prévia truncada em 8 casas e resultado oficial da API
// (FR-023 a FR-027, FR-048, FR-050 a FR-053).

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const renderBuy = (search = '', options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, { session: SESSION, initialPath: `/compra${search}`, ...options });

type Screen = Awaited<ReturnType<typeof renderBuy>>['screen'];

const amountInput = (screen: Screen) => screen.getByLabelText('Valor (R$)');
const previewButton = (screen: Screen) => screen.getByRole('button', { name: 'Ver prévia' });
const dialog = (screen: Screen) => screen.getByRole('dialog', { name: 'Prévia da compra' });
const confirmButton = (screen: Screen) => dialog(screen).getByRole('button', { name: 'Confirmar' });
const headerBalance = (screen: Screen) => textOf(screen.getByRole('banner').getByRole('status'));
const resultCard = (screen: Screen) =>
  screen.getByRole('main').getByRole('status').filter({ hasText: 'Compra realizada' });
// Com o diálogo aberto o resto da página fica inerte; a atualização vem de fora dele.
const refreshQuoteBehindDialog = (screen: Screen) => {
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

const buy = async (screen: Screen, amount: string) => {
  await openPreview(screen, amount);
  await userEvent.click(confirmButton(screen));
};

describe('BuyScreen', () => {
  it('exibe saldo disponível e cotação de venda com horário (FR-023)', async () => {
    const { screen } = await renderBuy('', {
      scenarios: scenarios.respondWith('GET /v1/balance', balance1000),
    });
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Compra' })).toBeVisible();
    const main = textOf(screen.getByRole('main'));
    await expect.poll(main).toContain('Saldo disponívelR$ 1.000,00');
    await expect.poll(main).toContain('Cotação de vendaR$ 500.000,00');
    expect(main()).toContain('às 13:10');
    expect(main()).not.toContain('Cotação de compra');
  });

  it('cenário 1: "500,00" → prévia com valor, cotação (13:10), 0,00100000 BTC e aviso', async () => {
    const { screen } = await renderBuy('', {
      scenarios: scenarios.respondWith('GET /v1/balance', balance1000),
    });
    await openPreview(screen, '500,00');
    const text = textOf(dialog(screen))();
    expect(text).toContain('ValorR$ 500,00');
    expect(text).toContain('Cotação de vendaR$ 500.000,00 (13:10)');
    expect(text).toContain('0,00100000 BTC (Estimativa, não vinculante)');
    expect(text).toContain('A compra usará a cotação do momento da confirmação');
    expect(countRequests('POST /v1/purchases')).toBe(0);
  });

  it('cenário 2: cotação R$ 350.000,00 e "100,00" → 0,00028571 BTC (truncado)', async () => {
    const { screen } = await renderBuy('', {
      scenarios: scenarios.respondWith('GET /v1/quotes/current', {
        ...quoteCurrent,
        sellPrice: '350000.00',
      }),
    });
    await openPreview(screen, '100,00');
    expect(textOf(dialog(screen))()).toContain('0,00028571 BTC');
  });

  it('cenário 3: confirmar → resultado oficial da API e cabeçalho atualizado sem nova consulta', async () => {
    const { screen } = await renderBuy('', {
      scenarios: scenarios.respondWith('GET /v1/balance', balance1000),
    });
    await expect.poll(headerBalance(screen)).toContain('R$ 1.000,00');
    const balanceCalls = countRequests('GET /v1/balance');

    await buy(screen, '500,00');

    const result = resultCard(screen);
    await expect.element(result).toBeVisible();
    const text = textOf(result)();
    expect(text).toContain('Valor investidoR$ 500,00');
    expect(text).toContain('BTC comprado0,00100000 BTC');
    expect(text).toContain('Cotação usadaR$ 500.000,00');
    expect(text).toContain('Data e hora30/10/2026 13:10');
    expect(text).toContain('Novo saldoR$ 500,00');
    expect(text).toContain('Um e-mail de confirmação será enviado');
    await expect.element(dialog(screen)).not.toBeInTheDocument();
    await expect.poll(headerBalance(screen)).toContain('R$ 500,00');
    expect(countRequests('GET /v1/balance')).toBe(balanceCalls);
    expect(requestLog.find((entry) => entry.route === 'POST /v1/purchases')?.body).toEqual({
      amount: '500.00',
    });
  });

  it('cenário 4: resultado com quantidade diferente da prévia é exibido como sucesso', async () => {
    const { screen } = await renderBuy('', {
      scenarios: scenarios.purchaseAt520k(),
    });
    await openPreview(screen, '500,00');
    expect(textOf(dialog(screen))()).toContain('0,00100000 BTC');
    await userEvent.click(confirmButton(screen));

    await expect.element(resultCard(screen)).toBeVisible();
    expect(textOf(resultCard(screen))()).toContain('BTC comprado0,00096153 BTC');
    expect(textOf(resultCard(screen))()).toContain('Cotação usadaR$ 520.000,00');
    expect(screen.getByRole('alert').all()).toHaveLength(0);
  });

  it('cenário 5: cotação muda para R$ 520.000,00 (13:11) → prévia recalculada sem ação', async () => {
    const { screen } = await renderBuy();
    await openPreview(screen, '500,00');
    expect(textOf(dialog(screen))()).toContain('0,00100000 BTC');

    worker.use(...scenarios.quoteChangesTo520k());
    refreshQuoteBehindDialog(screen);

    await expect.poll(textOf(dialog(screen))).toContain('R$ 520.000,00 (13:11)');
    expect(textOf(dialog(screen))()).toContain('0,00096153 BTC');
  });

  it('cenário 6: saldo insuficiente → mensagem específica e cabeçalho inalterado', async () => {
    const { screen } = await renderBuy('', {
      scenarios: [
        ...scenarios.respondWith('GET /v1/balance', balance100),
        ...scenarios.insufficientBalance(),
      ],
    });
    await expect.poll(headerBalance(screen)).toContain('R$ 100,00');
    await buy(screen, '100,01');

    await expect
      .element(screen.getByRole('alert').getByText('Saldo insuficiente para esta compra'))
      .toBeVisible();
    await expect.element(dialog(screen)).not.toBeInTheDocument();
    expect(headerBalance(screen)()).toContain('R$ 100,00');
    expect(resultCard(screen).all()).toHaveLength(0);
  });

  it('cenário 7: InvalidAmount da API → "pequeno demais" junto ao campo', async () => {
    const { screen } = await renderBuy('', {
      scenarios: scenarios.invalidAmount('POST /v1/purchases'),
    });
    await buy(screen, '0,01');
    await expect
      .element(amountInput(screen))
      .toHaveAccessibleDescription(messageFor({ kind: 'InvalidAmount' }, 'buy'));
    await expect.element(amountInput(screen)).toHaveAttribute('aria-invalid', 'true');
  });

  it('cenário 8: cotação indisponível → prévia indisponível com mensagem e tentar de novo; volta ao normal', async () => {
    const { screen } = await renderBuy('', { scenarios: scenarios.quoteUnavailable() });
    const alert = screen
      .getByRole('alert')
      .filter({ hasText: 'Prévia e compra ficam indisponíveis' });
    await expect.element(alert).toBeVisible();
    await expect.element(previewButton(screen)).toBeDisabled();

    worker.resetHandlers();
    await userEvent.click(alert.getByRole('button', { name: 'Tentar de novo', exact: true }));

    await expect.element(previewButton(screen)).toBeEnabled();
    await expect.element(alert).not.toBeInTheDocument();
    await openPreview(screen, '500,00');
  });

  it('cenário 8: cotação desatualizada → prévia aberta fecha e confirmação fica indisponível', async () => {
    const { screen } = await renderBuy();
    await openPreview(screen, '500,00');

    worker.use(...scenarios.quoteUnavailable());
    refreshQuoteBehindDialog(screen);

    await expect.element(dialog(screen)).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('alert').filter({ hasText: 'Prévia e compra ficam indisponíveis' }))
      .toBeVisible();
    await expect.element(previewButton(screen)).toBeDisabled();
    expect(countRequests('POST /v1/purchases')).toBe(0);
  });

  it('cenário 9: duplo clique em "Confirmar" → exatamente uma compra', async () => {
    const { screen } = await renderBuy();
    await openPreview(screen, '500,00');
    worker.use(...scenarios.delay(500));
    await userEvent.dblClick(confirmButton(screen));
    await expect.element(confirmButton(screen)).toBeDisabled();
    await expect.element(resultCard(screen)).toBeVisible();
    expect(countRequests('POST /v1/purchases')).toBe(1);
  });

  it(
    'cenário 10: sem resposta → orientação de conferir saldo, posição e extrato, sem reenvio',
    { timeout: 30_000 },
    async () => {
      const { screen } = await renderBuy('', {
        scenarios: scenarios.neverResponds('POST /v1/purchases'),
      });
      await buy(screen, '500,00');
      const alert = screen.getByRole('alert');
      await expect
        .element(alert.getByText(messageFor({ kind: 'OutcomeUnknown' }, 'buy')), {
          timeout: 20_000,
        })
        .toBeVisible();
      expect(messageFor({ kind: 'OutcomeUnknown' }, 'buy')).toContain('posição');
      await expect
        .element(alert.getByRole('link', { name: 'Ver saldo no Dashboard' }))
        .toHaveAttribute('href', '/');
      await expect
        .element(alert.getByRole('link', { name: 'Ver posição' }))
        .toHaveAttribute('href', '/posicao');
      await expect
        .element(alert.getByRole('link', { name: 'Ver extrato' }))
        .toHaveAttribute('href', '/extrato');
      await expect.element(previewButton(screen)).toBeDisabled();
      expect(countRequests('POST /v1/purchases')).toBe(1);
    },
  );

  it('saldo R$ 0,00 → atalho para depositar', async () => {
    const { screen } = await renderBuy('', {
      scenarios: scenarios.respondWith('GET /v1/balance', balanceZero),
    });
    await expect
      .element(screen.getByRole('main').getByRole('link', { name: 'Depositar' }))
      .toHaveAttribute('href', '/deposito');
  });

  it('"Nova operação" volta ao formulário vazio', async () => {
    const { screen } = await renderBuy();
    await buy(screen, '500,00');
    await userEvent.click(screen.getByRole('button', { name: 'Nova operação' }));
    await expect.element(amountInput(screen)).toHaveValue('');
    await expect.element(resultCard(screen)).not.toBeInTheDocument();
  });

  it('notice=verify-operation exibe a orientação de conferência', async () => {
    const { screen } = await renderBuy('?notice=verify-operation');
    await expect
      .element(screen.getByText('Confira saldo e extrato antes de tentar de novo'))
      .toBeVisible();
  });
});
