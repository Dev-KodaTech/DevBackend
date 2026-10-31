import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { scenarios } from '../../msw/scenarios';
import { getRequestLog, renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

// US9 (P3): Mercado com cotação, histórico de 24 h e volume do dia em blocos independentes.

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const renderMarket = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, { session: SESSION, initialPath: '/mercado', ...options });

type Screen = Awaited<ReturnType<typeof renderMarket>>['screen'];

const region = (screen: Screen, name: string) => screen.getByRole('region', { name });

const SECTIONS = {
  quote: 'Cotação atual',
  chart: 'Cotação nas últimas 24 horas',
  volume: 'Volume do dia',
} as const;

const TABLE = 'Cotações de compra e de venda nas últimas 24 horas';

/** O chunk do Recharts é baixado sob demanda na primeira exibição do gráfico. */
const CHART_TIMEOUT = { timeout: 5000 };

const curves = (screen: Screen) => [
  ...screen.container.querySelectorAll<SVGPathElement>('path.recharts-line-curve'),
];

/** Cada `M` do atributo `d` inicia um trecho contínuo da linha. */
const segmentsOf = (path: SVGPathElement) => (path.getAttribute('d') ?? '').split('M').length - 1;

const waitForChart = async (screen: Screen) => {
  await expect.poll(() => curves(screen).length, CHART_TIMEOUT).toBe(2);
};

const routesSince = (before: number) =>
  getRequestLog()
    .slice(before)
    .map((entry) => entry.route);

/** Módulos do gráfico já pedidos ao servidor (o Vite serve cada módulo como recurso). */
const chartModuleRequests = () =>
  performance
    .getEntriesByType('resource')
    .filter((entry) => /quote-chart|recharts/.test(entry.name));

afterEach(async () => {
  await page.viewport(1280, 800);
});

describe('Mercado', () => {
  // Primeiro do arquivo: o módulo do gráfico ainda não foi carregado nesta página.
  it('Recharts em chunk próprio, carregado sob demanda com o carregamento visível antes', async () => {
    expect(chartModuleRequests()).toHaveLength(0);
    const { screen } = await renderMarket();
    const chart = region(screen, SECTIONS.chart);
    await expect.element(chart.getByRole('button', { name: 'Ver como gráfico' })).toBeVisible();
    await waitForChart(screen);
    expect(chartModuleRequests().length).toBeGreaterThan(0);
  });

  it('cenário 1: compra, venda e horário em Brasília, com "Atualizar agora"', async () => {
    const { screen, app } = await renderMarket();
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Mercado' })).toBeVisible();
    expect(document.title).toBe('Mercado · Bitcoins');

    const quote = region(screen, SECTIONS.quote);
    await expect.poll(textOf(quote)).toContain('R$ 350.000,00');
    expect(textOf(quote)()).toContain('R$ 500.000,00');
    expect(textOf(quote)()).toContain('às 13:10');

    await expect.poll(() => app.queryClient.isFetching()).toBe(0);
    const before = getRequestLog().length;
    await userEvent.click(quote.getByRole('button', { name: 'Atualizar agora' }));
    await expect.poll(() => routesSince(before)).toContain('GET /v1/quotes/current');
    expect(routesSince(before)).not.toContain('GET /v1/quotes/history');
    expect(routesSince(before)).not.toContain('GET /v1/volume/daily');
  });

  it('cenário 2: 144 pontos → duas séries contínuas, legenda e leitura por teclado', async () => {
    const { screen } = await renderMarket();
    await waitForChart(screen);
    expect(curves(screen).map(segmentsOf)).toEqual([1, 1]);
    const chart = region(screen, SECTIONS.chart);
    expect(textOf(chart)()).toContain('compra (linha contínua)');
    expect(textOf(chart)()).toContain('venda (linha tracejada)');

    const surface = chart.getByRole('img', { name: /cotações de compra .* e de venda/ });
    await expect.element(surface).toHaveAttribute('tabindex', '0');
    expect(surface.element().getAttribute('aria-label')).toContain('144 horários');
  });

  it('cenário 3: lacuna de 40 min interrompe as duas séries', async () => {
    const { screen } = await renderMarket({ scenarios: scenarios.historyWithGap() });
    await waitForChart(screen);
    expect(curves(screen).map(segmentsOf)).toEqual([2, 2]);
  });

  it('cenário 4: "Ver como tabela" → 140 linhas + lacuna sinalizada, e volta ao gráfico', async () => {
    const { screen } = await renderMarket({ scenarios: scenarios.historyWithGap() });
    await waitForChart(screen);
    const chart = region(screen, SECTIONS.chart);
    await userEvent.click(chart.getByRole('button', { name: 'Ver como tabela' }));

    const rows = [
      ...chart.getByLabelText(TABLE).element().querySelectorAll<HTMLElement>('tbody tr'),
    ];
    const gapRows = rows.filter((row) => row.textContent.startsWith('Sem registro'));
    expect(rows).toHaveLength(141);
    expect(gapRows.map((row) => row.textContent)).toEqual(['Sem registro entre 13:10 e 13:50']);

    const toChart = chart.getByRole('button', { name: 'Ver como gráfico' });
    await userEvent.click(toChart);
    await waitForChart(screen);
    await expect.element(toChart).toHaveFocus();
  });

  it('cenário 5: sem pontos → mensagem em vez do gráfico', async () => {
    const { screen } = await renderMarket({ scenarios: scenarios.emptyHistory() });
    const chart = region(screen, SECTIONS.chart);
    await expect.poll(textOf(chart)).toContain('Nenhum registro nas últimas 24 horas');
    expect(screen.container.querySelector('svg.recharts-surface')).toBeNull();
    await expect.poll(textOf(region(screen, SECTIONS.volume))).toContain('BTC comprados');
  });

  it('cenário 6: volume com 8 casas e a data em dd/mm/aaaa', async () => {
    const { screen } = await renderMarket();
    const volume = region(screen, SECTIONS.volume);
    await expect.poll(textOf(volume)).toContain('0,00300000 BTC comprados');
    expect(textOf(volume)()).toContain('0,00050000 BTC vendidos');
    expect(textOf(volume)()).toContain('em 30/10/2026');
  });

  it('cenário 6: sem operações no dia → 0,00000000 BTC nos dois', async () => {
    const { screen } = await renderMarket({ scenarios: scenarios.zeroVolume() });
    const volume = region(screen, SECTIONS.volume);
    await expect.poll(textOf(volume)).toContain('0,00000000 BTC comprados');
    expect(textOf(volume)()).toContain('0,00000000 BTC vendidos');
  });

  it('cenário 7: cotação indisponível → só o bloco de cotação em aviso', async () => {
    const { screen } = await renderMarket({ scenarios: scenarios.quoteUnavailable() });
    const quote = region(screen, SECTIONS.quote);
    await expect.poll(textOf(quote.getByRole('alert'))).toContain('Cotação indisponível');
    await expect
      .element(quote.getByRole('button', { name: 'Tentar de novo: cotação' }))
      .toBeVisible();

    await waitForChart(screen);
    await expect.poll(textOf(region(screen, SECTIONS.volume))).toContain('BTC comprados');
    await expect.element(region(screen, SECTIONS.chart).getByRole('alert')).not.toBeInTheDocument();
    await expect
      .element(region(screen, SECTIONS.volume).getByRole('alert'))
      .not.toBeInTheDocument();
  });

  it('"Atualizar histórico" e "Atualizar volume" reconsultam só o próprio bloco', async () => {
    const { screen, app } = await renderMarket();
    await waitForChart(screen);
    await expect.poll(textOf(region(screen, SECTIONS.volume))).toContain('BTC comprados');
    await expect.poll(() => app.queryClient.isFetching()).toBe(0);

    let before = getRequestLog().length;
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar histórico' }));
    await expect.poll(() => routesSince(before)).toEqual(['GET /v1/quotes/history']);

    await expect.poll(() => app.queryClient.isFetching()).toBe(0);
    before = getRequestLog().length;
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar volume' }));
    await expect.poll(() => routesSince(before)).toEqual(['GET /v1/volume/daily']);
  });

  it('abrir o Mercado depois do Dashboard reconsulta histórico e volume, mesmo com cache', async () => {
    const { screen, app } = await renderMarket({ initialPath: '/' });
    await expect
      .element(screen.getByRole('heading', { level: 1, name: 'Dashboard' }))
      .toBeVisible();
    await expect.poll(textOf(region(screen, SECTIONS.volume))).toContain('BTC comprados');
    await expect.poll(() => app.queryClient.isFetching()).toBe(0);

    worker.resetHandlers();
    const before = getRequestLog().length;
    await app.router.navigate({ to: '/mercado' });
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Mercado' })).toBeVisible();
    await expect.poll(() => routesSince(before)).toContain('GET /v1/quotes/history');
    await expect.poll(() => routesSince(before)).toContain('GET /v1/volume/daily');
  });

  it('360 px sem rolagem horizontal', async () => {
    await page.viewport(360, 800);
    const { screen } = await renderMarket();
    await waitForChart(screen);
    await expect.poll(textOf(region(screen, SECTIONS.volume))).toContain('BTC comprados');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  });
});
