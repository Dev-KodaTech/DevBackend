import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { WalletSummary } from '../../../src/interface/components/blocks/wallet-summary';
import { queryKeys } from '../../../src/interface/queries/query-keys';
import { positionGain, positionLoss } from '../../msw/fixtures';
import { scenarios } from '../../msw/scenarios';
import { getRequestLog, renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

// US2 (P1): resumo da carteira com saldo e posição independentes (FR-017, FR-018, SC-011).

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const renderSummary = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<WalletSummary />, { session: SESSION, ...options });

type Screen = Awaited<ReturnType<typeof renderSummary>>['screen'];

const allText = (screen: Screen) => () => screen.container.textContent;

describe('resumo da carteira', () => {
  it('cenário 1: saldo, investido, bruto, resultado e variação com texto "alta"', async () => {
    const { screen } = await renderSummary();
    await expect.poll(allText(screen)).toContain('Variação total');
    const text = allText(screen)();
    expect(text).toContain('Saldo disponívelR$ 180,00');
    expect(text).toContain('Total investidoR$ 500,00');
    expect(text).toContain('Valor bruto atualR$ 550,00');
    expect(text).toContain('Resultado+R$ 50,00');
    expect(text).toContain('+10,00%');
    expect(text).toContain('alta');
    expect(text).toContain('derivado da posição atual às 13:10');
  });

  it('cenário 2: +1,23% e +R$ 12,34 (arredonda para baixo)', async () => {
    const { screen } = await renderSummary({
      scenarios: scenarios.respondWith('GET /v1/investments', positionGain),
    });
    await expect.poll(allText(screen)).toContain('+1,23%');
    expect(allText(screen)()).toContain('+R$ 12,34');
    expect(allText(screen)()).toContain('alta');
  });

  it('cenário 2: −1,24% e −R$ 12,39 com texto "queda"', async () => {
    const { screen } = await renderSummary({
      scenarios: scenarios.respondWith('GET /v1/investments', positionLoss),
    });
    await expect.poll(allText(screen)).toContain('−1,24%');
    expect(allText(screen)()).toContain('−R$ 12,39');
    expect(allText(screen)()).toContain('queda');
  });

  it('sem investimentos: só o saldo e o convite com atalho para a Compra', async () => {
    const { screen } = await renderSummary({ scenarios: scenarios.emptyPositions() });
    await expect.poll(allText(screen)).toContain('Você ainda não tem investimentos');
    expect(allText(screen)()).toContain('R$ 180,00');
    expect(allText(screen)()).not.toContain('Total investido');
    await expect
      .element(screen.getByRole('link', { name: 'Comprar bitcoin' }))
      .toHaveAttribute('href', '/compra');
  });

  it('cotação indisponível: saldo visível e aviso nos totais com tentar de novo', async () => {
    const { screen } = await renderSummary({ scenarios: scenarios.quoteUnavailable() });
    await expect.poll(textOf(screen.getByRole('alert'))).toContain('Cotação indisponível');
    await expect.poll(allText(screen)).toContain('R$ 180,00');
    expect(allText(screen)()).not.toContain('Total investido');
    await expect
      .element(screen.getByRole('button', { name: 'Tentar de novo: posição' }))
      .toBeVisible();
  });

  it('falha da posição: saldo visível e "tentar de novo" reconsulta só a posição', async () => {
    const { screen } = await renderSummary({ scenarios: scenarios.positionsNetworkError() });
    await expect.poll(textOf(screen.getByRole('alert'))).toContain('Sem conexão');
    await expect.poll(allText(screen)).toContain('R$ 180,00');

    worker.resetHandlers();
    const before = getRequestLog().length;
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo: posição' }));

    await expect.poll(allText(screen)).toContain('Total investidoR$ 500,00');
    expect(
      getRequestLog()
        .slice(before)
        .map((entry) => entry.route),
    ).toEqual(['GET /v1/investments']);
  });

  it('cotação indisponível depois da posição carregada: totais mantidos como "desatualizada"', async () => {
    const { screen, app } = await renderSummary();
    await expect.poll(allText(screen)).toContain('Valor bruto atualR$ 550,00');

    worker.use(...scenarios.quoteUnavailable());
    await app.queryClient.refetchQueries({ queryKey: queryKeys.positions });

    await expect.poll(allText(screen)).toContain('desatualizada');
    const text = allText(screen)();
    expect(text).toContain('Valor bruto atualR$ 550,00');
    expect(text).toContain('derivado da posição atual às 13:10');
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
  });
});
