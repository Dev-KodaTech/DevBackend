import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { messageFor } from '../../../src/interface/errors/api-error-messages';
import { balance50 } from '../../msw/fixtures';
import { countRequests, requestLog, scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';
import { textOf } from '../support/text';

// US3 (P1): depósito simulado com resultado oficial da API (FR-020 a FR-022, FR-051 a FR-053).

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const renderDeposit = (search = '', options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, { session: SESSION, initialPath: `/deposito${search}`, ...options });

type Screen = Awaited<ReturnType<typeof renderDeposit>>['screen'];

const amountInput = (screen: Screen) => screen.getByLabelText('Valor (R$)');
const confirmButton = (screen: Screen) =>
  screen.getByRole('button', { name: 'Confirmar depósito' });
const headerBalance = (screen: Screen) => textOf(screen.getByRole('banner').getByRole('status'));
const resultCard = (screen: Screen) =>
  screen.getByRole('main').getByRole('status').filter({ hasText: 'Depósito realizado' });

const deposit = async (screen: Screen, amount: string) => {
  await userEvent.fill(amountInput(screen), amount);
  await userEvent.click(confirmButton(screen));
};

describe('DepositScreen', () => {
  it('avisa de forma visível que o depósito é simulado (FR-022)', async () => {
    const { screen } = await renderDeposit();
    await expect
      .element(screen.getByText('Depósito simulado: nenhum dinheiro real é movimentado'))
      .toBeVisible();
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Depósito' })).toBeVisible();
  });

  it('cenário 1: resultado com valor, novo saldo da API e aviso de e-mail; cabeçalho sem nova consulta', async () => {
    const { screen } = await renderDeposit('', {
      scenarios: scenarios.respondWith('GET /v1/balance', balance50),
    });
    await expect.poll(headerBalance(screen)).toContain('R$ 50,00');
    const balanceCalls = countRequests('GET /v1/balance');

    await deposit(screen, '1.234,56');

    const result = resultCard(screen);
    await expect.element(result).toBeVisible();
    expect(textOf(result)()).toContain('Valor depositadoR$ 1.234,56');
    expect(textOf(result)()).toContain('Novo saldoR$ 1.284,56');
    expect(textOf(result)()).toContain('Um e-mail de confirmação será enviado');
    expect(resultCard(screen).all()).toHaveLength(1);
    await expect.poll(headerBalance(screen)).toContain('R$ 1.284,56');
    expect(countRequests('GET /v1/balance')).toBe(balanceCalls);
    expect(requestLog.find((entry) => entry.route === 'POST /v1/deposits')?.body).toEqual({
      amount: '1234.56',
    });
  });

  it.each([
    ['10,005', 'Use no máximo 2 casas decimais'],
    ['0', 'Informe um valor maior que zero'],
    ['-5', 'Use o formato 1.234,56'],
    ['', 'Informe um valor'],
  ])('cenário 2: "%s" → mensagem junto ao campo e nenhuma requisição', async (amount, message) => {
    const { screen } = await renderDeposit();
    await deposit(screen, amount);
    await expect.element(amountInput(screen)).toHaveAccessibleDescription(message);
    await expect.element(amountInput(screen)).toHaveAttribute('aria-invalid', 'true');
    // O valor digitado não é arredondado nem truncado.
    await expect.element(amountInput(screen)).toHaveValue(amount);
    expect(countRequests('POST /v1/deposits')).toBe(0);
  });

  it('cenário 3: "1000000" é aceito e reformatado para 1.000.000,00', async () => {
    const { screen } = await renderDeposit();
    await userEvent.fill(amountInput(screen), '1000000');
    await userEvent.tab();
    await expect.element(amountInput(screen)).toHaveValue('1.000.000,00');
    await userEvent.click(confirmButton(screen));
    await expect.element(resultCard(screen)).toBeVisible();
    expect(requestLog.find((entry) => entry.route === 'POST /v1/deposits')?.body).toEqual({
      amount: '1000000.00',
    });
  });

  it('cenário 4: duplo clique → uma requisição e botão bloqueado até a resposta', async () => {
    const { screen } = await renderDeposit('', { scenarios: scenarios.delay(500) });
    await userEvent.fill(amountInput(screen), '1.234,56');
    await userEvent.dblClick(confirmButton(screen));
    await expect.element(confirmButton(screen)).toBeDisabled();
    await expect.element(resultCard(screen)).toBeVisible();
    expect(countRequests('POST /v1/deposits')).toBe(1);
  });

  it(
    'cenário 5: sem resposta → orientação de conferir saldo e extrato, sem reenvio',
    { timeout: 30_000 },
    async () => {
      const { screen } = await renderDeposit('', {
        scenarios: scenarios.neverResponds('POST /v1/deposits'),
      });
      await deposit(screen, '1.234,56');
      const alert = screen.getByRole('alert');
      await expect
        .element(alert.getByText(messageFor({ kind: 'OutcomeUnknown' })), { timeout: 20_000 })
        .toBeVisible();
      await expect
        .element(alert.getByRole('link', { name: 'Ver saldo no Dashboard' }))
        .toHaveAttribute('href', '/');
      await expect
        .element(alert.getByRole('link', { name: 'Ver extrato' }))
        .toHaveAttribute('href', '/extrato');
      expect(countRequests('POST /v1/deposits')).toBe(1);
    },
  );

  it('InvalidAmount da API → mensagem junto ao campo', async () => {
    const { screen } = await renderDeposit('', { scenarios: scenarios.invalidAmount() });
    await deposit(screen, '1,00');
    await expect
      .element(amountInput(screen))
      .toHaveAccessibleDescription(messageFor({ kind: 'InvalidAmount' }, 'deposit'));
  });

  it('RateLimited → mensagem e botão reabilitado', async () => {
    const { screen } = await renderDeposit('', {
      scenarios: scenarios.rateLimited(30, 'POST /v1/deposits'),
    });
    await expect.poll(headerBalance(screen)).toContain('R$ 180,00');
    await deposit(screen, '1,00');
    await expect
      .element(
        screen
          .getByRole('alert')
          .getByText('Muitas tentativas. Aguarde 30 segundos e tente de novo.'),
      )
      .toBeVisible();
    await expect.element(confirmButton(screen)).toBeEnabled();
    // Recusa não altera o saldo exibido (FR-053).
    expect(headerBalance(screen)()).toContain('R$ 180,00');
  });

  it('"Nova operação" volta ao formulário vazio', async () => {
    const { screen } = await renderDeposit();
    await deposit(screen, '1.234,56');
    await userEvent.click(screen.getByRole('button', { name: 'Nova operação' }));
    await expect.element(amountInput(screen)).toHaveValue('');
    await expect.element(resultCard(screen)).not.toBeInTheDocument();
  });

  it('notice=verify-operation exibe a orientação de conferência', async () => {
    const { screen } = await renderDeposit('?notice=verify-operation');
    await expect
      .element(screen.getByText('Confira saldo e extrato antes de tentar de novo'))
      .toBeVisible();
  });
});
