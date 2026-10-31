import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { scenarios } from '../../msw/scenarios';
import { getRequestLog, renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

// US2 (P1): quatro blocos que carregam, falham e se recuperam de forma independente.

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const renderDashboard = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, { session: SESSION, initialPath: '/', ...options });

type Screen = Awaited<ReturnType<typeof renderDashboard>>['screen'];

const region = (screen: Screen, name: string) => screen.getByRole('region', { name });

/** O chunk do Recharts é baixado sob demanda na primeira exibição do gráfico. */
const CHART_TIMEOUT = { timeout: 5000 };

const SECTIONS = {
  summary: 'Resumo da carteira',
  chart: 'Cotação nas últimas 24 horas',
  volume: 'Volume do dia',
  entries: 'Últimas movimentações',
} as const;

afterEach(async () => {
  await page.viewport(1280, 800);
});

describe('Dashboard', () => {
  it('título "Dashboard" e os quatro blocos com conteúdo', async () => {
    const { screen } = await renderDashboard();
    await expect
      .element(screen.getByRole('heading', { level: 1, name: 'Dashboard' }))
      .toBeVisible();
    expect(document.title).toBe('Dashboard · Bitcoins');

    await expect.poll(textOf(region(screen, SECTIONS.summary))).toContain('+10,00%');
    await expect
      .poll(textOf(region(screen, SECTIONS.chart)), CHART_TIMEOUT)
      .toContain('compra (linha contínua)');
    await expect
      .poll(textOf(region(screen, SECTIONS.volume)))
      .toContain('0,00300000 BTC comprados');
    await expect.poll(textOf(region(screen, SECTIONS.entries))).toContain('Ver extrato');
  });

  it('cotação indisponível: só o resumo de investimentos e o bloco do gráfico em aviso', async () => {
    const { screen } = await renderDashboard({ scenarios: scenarios.quoteUnavailable() });

    await expect
      .poll(textOf(region(screen, SECTIONS.summary).getByRole('alert')))
      .toContain('Cotação indisponível');
    await expect.poll(textOf(region(screen, SECTIONS.summary))).toContain('R$ 180,00');
    await expect
      .poll(textOf(region(screen, SECTIONS.chart).getByRole('alert')))
      .toContain('Cotação indisponível');

    await expect
      .poll(textOf(region(screen, SECTIONS.volume)))
      .toContain('0,00300000 BTC comprados');
    await expect.poll(textOf(region(screen, SECTIONS.entries))).toContain('Ver extrato');
    await expect
      .element(region(screen, SECTIONS.volume).getByRole('alert'))
      .not.toBeInTheDocument();
    await expect
      .element(region(screen, SECTIONS.entries).getByRole('alert'))
      .not.toBeInTheDocument();
  });

  it('"tentar de novo" de um bloco não gera requisições dos outros', async () => {
    const { screen, app } = await renderDashboard({
      scenarios: scenarios.internalError('GET /v1/volume/daily'),
    });
    const volume = region(screen, SECTIONS.volume);
    await expect.element(volume.getByRole('alert')).toBeVisible();
    await expect.poll(textOf(region(screen, SECTIONS.entries))).toContain('Ver extrato');
    await expect.poll(textOf(region(screen, SECTIONS.summary))).toContain('+10,00%');
    await expect
      .poll(textOf(region(screen, SECTIONS.chart)), CHART_TIMEOUT)
      .toContain('compra (linha contínua)');

    // A cotação reconsulta a posição ao chegar: espera a rede ficar quieta antes de medir.
    await expect.poll(() => app.queryClient.isFetching()).toBe(0);
    worker.resetHandlers();
    const before = getRequestLog().length;
    await userEvent.click(volume.getByRole('button', { name: 'Tentar de novo: volume do dia' }));

    await expect.poll(textOf(volume)).toContain('0,00300000 BTC comprados');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(
      getRequestLog()
        .slice(before)
        .map((entry) => entry.route),
    ).toEqual(['GET /v1/volume/daily']);
  });

  it('360 px sem rolagem horizontal', async () => {
    await page.viewport(360, 800);
    const { screen } = await renderDashboard();
    await expect
      .poll(textOf(region(screen, SECTIONS.chart)), CHART_TIMEOUT)
      .toContain('compra (linha contínua)');
    await expect.poll(textOf(region(screen, SECTIONS.summary))).toContain('+10,00%');
    await expect.poll(textOf(region(screen, SECTIONS.entries))).toContain('Ver extrato');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  });
});
