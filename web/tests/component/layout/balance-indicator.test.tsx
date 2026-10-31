import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent, type Locator } from 'vitest/browser';
import { moneyFromDecimalString } from '../../../src/domain/money';
import { queryKeys } from '../../../src/interface/queries/query-keys';
import { setBalance } from '../../../src/interface/queries/use-balance';
import { countRequests, scenarios } from '../../msw/scenarios';
import { getRequestLog, renderWithProviders } from '../support/render';
import { worker } from '../support/worker';

// US4 (P1): saldo no cabeçalho de toda tela autenticada (FR-013, FR-014).

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const renderAt = (initialPath = '/', options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, { session: SESSION, initialPath, ...options });

/** Texto atual de um elemento (vazio enquanto ele não existe), para `expect.poll`. */
const textOf = (locator: Locator) => () => locator.query()?.textContent ?? '';

type Screen = Awaited<ReturnType<typeof renderAt>>['screen'];

/** O indicador de saldo é o único `status` dentro do cabeçalho (`banner`). */
const balanceStatus = (screen: Screen) => screen.getByRole('banner').getByRole('status');

const balanceText = (screen: Screen) => textOf(balanceStatus(screen));

const retryButton = (screen: Screen) =>
  screen.getByRole('banner').getByRole('button', { name: 'Tentar de novo: saldo' });

/**
 * Mostra R$ 180,00 e, a partir daí, toda consulta de saldo falha por rede. Usa o Depósito, que
 * não observa o saldo, e espera a tela carregar: no Dashboard, o resumo da carteira montando
 * depois (ou o `onResolved` da rota lazy) refaz o saldo sozinho e corre com o "tentar de novo".
 */
const renderThenFail = async () => {
  const result = await renderAt('/deposito');
  await expect
    .element(result.screen.getByRole('heading', { level: 1, name: 'Depósito' }))
    .toBeVisible();
  await expect.poll(balanceText(result.screen)).toContain('R$ 180,00');
  worker.use(...scenarios.balanceNetworkError());
  await result.app.queryClient.refetchQueries({ queryKey: queryKeys.balance });
  return result;
};

const money = (decimal: string) => {
  const parsed = moneyFromDecimalString(decimal);
  if (!parsed.isOk) throw new Error(`fixture inválida: ${decimal}`);
  return parsed.value;
};

const expectNoHorizontalScroll = () => {
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
    document.documentElement.clientWidth,
  );
};

afterEach(async () => {
  await page.viewport(1280, 800);
});

describe('indicador de saldo', () => {
  it('carregando: anuncia aria-busy enquanto a consulta não volta', async () => {
    const { screen } = await renderAt('/', {
      scenarios: scenarios.neverResponds('GET /v1/balance'),
    });
    await expect.element(balanceStatus(screen)).toHaveAttribute('aria-busy', 'true');
    expect(balanceText(screen)()).not.toContain('R$');
  });

  it('mostra o saldo da API em role="status" aria-live="polite"', async () => {
    const { screen } = await renderAt();
    await expect.poll(balanceText(screen)).toContain('R$ 180,00');
    expect(balanceText(screen)()).toContain('Saldo disponível');
    expect(balanceText(screen)()).not.toContain('desatualizado');
    await expect.element(balanceStatus(screen)).toHaveAttribute('aria-live', 'polite');
    await expect.element(balanceStatus(screen)).toHaveAttribute('aria-busy', 'false');
  });

  it('falha após sucesso: "desatualizado (último: R$ 180,00)" e tentar de novo refaz só o saldo', async () => {
    const { screen } = await renderThenFail();
    await expect.poll(balanceText(screen)).toContain('desatualizado (último: R$ 180,00)');

    worker.resetHandlers();
    const before = getRequestLog().length;
    await userEvent.click(retryButton(screen));

    await expect.poll(balanceText(screen)).not.toContain('desatualizado');
    expect(balanceText(screen)()).toContain('R$ 180,00');
    expect(
      getRequestLog()
        .slice(before)
        .map((entry) => entry.route),
    ).toEqual(['GET /v1/balance']);
    await expect.element(retryButton(screen)).not.toBeInTheDocument();
  });

  it('falha sem dado anterior: "Não foi possível consultar o saldo" + tentar de novo', async () => {
    const { screen } = await renderAt('/', { scenarios: scenarios.balanceNetworkError() });
    await expect.poll(balanceText(screen)).toContain('Não foi possível consultar o saldo');
    expect(balanceText(screen)()).not.toContain('R$');

    worker.resetHandlers();
    await userEvent.click(retryButton(screen));
    await expect.poll(balanceText(screen)).toContain('R$ 180,00');
  });

  it('setBalance com o saldo de uma operação atualiza o texto sem nova requisição', async () => {
    const { screen, app } = await renderAt();
    await expect.poll(balanceText(screen)).toContain('R$ 180,00');
    const calls = countRequests('GET /v1/balance');

    setBalance(app.queryClient, money('500.00'));

    await expect.poll(balanceText(screen)).toContain('R$ 500,00');
    expect(countRequests('GET /v1/balance')).toBe(calls);
  });

  it('navegar entre duas rotas protegidas reconsulta o saldo', async () => {
    const { screen, app } = await renderAt();
    await expect.poll(balanceText(screen)).toContain('R$ 180,00');
    const calls = countRequests('GET /v1/balance');

    await app.router.navigate({ to: '/extrato' });

    await expect.element(screen.getByRole('heading', { level: 1, name: 'Extrato' })).toBeVisible();
    await expect.poll(() => countRequests('GET /v1/balance')).toBe(calls + 1);
    await expect.poll(balanceText(screen)).toContain('R$ 180,00');
  });
});

describe('indicador de saldo — celular (360 px)', () => {
  it('saldo e "Sair" visíveis sem rolagem horizontal', async () => {
    await page.viewport(360, 800);
    const { screen } = await renderAt();
    await expect.poll(balanceText(screen)).toContain('R$ 180,00');
    await expect.element(balanceStatus(screen)).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Sair' })).toBeVisible();
    expectNoHorizontalScroll();
  });

  it('desatualizado com tentar de novo também cabe em 360 px', async () => {
    await page.viewport(360, 800);
    const { screen } = await renderThenFail();
    await expect.poll(balanceText(screen)).toContain('desatualizado');
    await expect.element(retryButton(screen)).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Sair' })).toBeVisible();
    expectNoHorizontalScroll();
  });
});
