import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { queryKeys } from '../../../src/interface/queries/query-keys';
import { positionAB, positionAllDirections, quote520k } from '../../msw/fixtures';
import { countRequests, scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

// US6 (P2): Posição FIFO com totais, explicação do spread e reconsulta a cada cotação
// (FR-028 a FR-033).

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const renderPositions = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, { session: SESSION, initialPath: '/posicao', ...options });

type Screen = Awaited<ReturnType<typeof renderPositions>>['screen'];

const main = (screen: Screen) => textOf(screen.getByRole('main'));
const totals = (screen: Screen) =>
  textOf(screen.getByRole('region', { name: 'Totais da posição' }));

/** Posição reconsultada depois da cotação de 13:11 (compra R$ 364.000,00). */
const positionAB520k = {
  investments: positionAB.investments.map((investment, index) => ({
    ...investment,
    priceVariationPercent: index === 0 ? '14.40' : '2.96',
    currentGrossValue: index === 0 ? '572.00' : '312.00',
  })),
  quote: { buyPrice: quote520k.buyPrice, quotedAt: quote520k.quotedAt },
};

describe('PositionsScreen', () => {
  it('cenário 1: título e A (20/10) antes de B (25/10) com os valores da API', async () => {
    const { screen } = await renderPositions({
      scenarios: scenarios.respondWith('GET /v1/investments', positionAB),
    });
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Posição' })).toBeVisible();
    expect(document.title).toBe('Posição · Bitcoins');

    await expect.poll(main(screen)).toContain('25/10/2026');
    const text = main(screen)();
    expect(text.indexOf('20/10/2026')).toBeLessThan(text.indexOf('25/10/2026'));
    expect(text).toContain('0,00157142 BTC');
    expect(text).toContain('R$ 353.535,35');
  });

  it('cenário 2: direção por sinal e texto (alta, queda, estável)', async () => {
    const { screen } = await renderPositions({
      scenarios: scenarios.respondWith('GET /v1/investments', positionAllDirections),
    });
    await expect.poll(main(screen)).toContain('0,00%estável');
    expect(main(screen)()).toContain('+10,00%alta');
    expect(main(screen)()).toContain('−1,00%queda');
  });

  it('cenário 3: rodapé R$ 740,00 / R$ 850,00 / +R$ 110,00', async () => {
    const { screen } = await renderPositions({
      scenarios: scenarios.respondWith('GET /v1/investments', positionAB),
    });
    await expect.poll(totals(screen)).toContain('Total investidoR$ 740,00');
    expect(totals(screen)()).toContain('Valor bruto atualR$ 850,00');
    expect(totals(screen)()).toContain('Resultado+R$ 110,00');
  });

  it('cenário 4: explicação curta do spread', async () => {
    const { screen } = await renderPositions();
    await expect
      .poll(textOf(screen.getByRole('main').getByRole('status')))
      .toContain('Essa diferença, o spread, faz o valor atual começar abaixo do valor investido');
  });

  it('cenário 5: sem investimentos → mensagem e atalho para a Compra', async () => {
    const { screen } = await renderPositions({ scenarios: scenarios.emptyPositions() });
    await expect.poll(main(screen)).toContain('Você ainda não tem investimentos');
    await expect
      .element(screen.getByRole('main').getByRole('link', { name: 'Comprar bitcoin' }))
      .toHaveAttribute('href', '/compra');
    expect(main(screen)()).not.toContain('Total investido');
  });

  it('cenário 6: "Atualizar agora" reconsulta a posição e mostra o novo horário', async () => {
    const { screen } = await renderPositions({
      scenarios: scenarios.respondWith('GET /v1/investments', positionAB),
    });
    await expect.poll(totals(screen)).toContain('R$ 850,00');
    await expect.poll(main(screen)).toContain('Cotação de compra às 13:10');
    const before = countRequests('GET /v1/investments');

    worker.use(
      ...scenarios.quoteChangesTo520k(),
      ...scenarios.respondWith('GET /v1/investments', positionAB520k),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar agora' }));

    await expect.poll(main(screen)).toContain('Cotação de compra às 13:11');
    expect(countRequests('GET /v1/investments')).toBe(before + 1);
    expect(main(screen)()).toContain('+14,40%');
    expect(totals(screen)()).toContain('Valor bruto atualR$ 884,00');
    expect(totals(screen)()).toContain('Resultado+R$ 144,00');
  });

  it('cenário 7: cotação indisponível → aviso com tentar de novo e nenhum valor calculado', async () => {
    const { screen } = await renderPositions({ scenarios: scenarios.quoteUnavailable() });
    await expect
      .element(screen.getByRole('button', { name: 'Tentar de novo: posição' }))
      .toBeVisible();
    expect(main(screen)()).toContain('Cotação indisponível');
    expect(main(screen)()).not.toContain('Total investido');
    expect(main(screen)()).not.toContain('R$ 550,00');
  });

  it('horário exibido é o `quote.quotedAt` da resposta de /v1/investments', async () => {
    const { screen } = await renderPositions({
      scenarios: scenarios.respondWith('GET /v1/investments', {
        ...positionAB,
        quote: { ...positionAB.quote, quotedAt: '2026-10-30T16:05:00.000Z' },
      }),
    });
    await expect.poll(main(screen)).toContain('Cotação de compra às 13:05');
  });

  it('cotação indisponível depois da posição carregada: linhas e rodapé mantidos como "desatualizada"', async () => {
    const { screen, app } = await renderPositions({
      scenarios: scenarios.respondWith('GET /v1/investments', positionAB),
    });
    await expect.poll(totals(screen)).toContain('R$ 850,00');

    worker.use(...scenarios.quoteUnavailable());
    await app.queryClient.refetchQueries({ queryKey: queryKeys.positions });

    await expect.poll(main(screen)).toContain('desatualizada');
    expect(main(screen)()).toContain('25/10/2026');
    expect(main(screen)()).toContain('Cotação de compra às 13:10');
    expect(totals(screen)()).toContain('Total investidoR$ 740,00');
    await expect
      .element(screen.getByRole('button', { name: 'Tentar de novo: posição' }))
      .toBeVisible();
  });
});
