import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { ChartOrTable } from '../../../src/interface/components/blocks/chart-or-table';
import { scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';
import { textOf } from '../support/text';

// US2/US9: gráfico de 24 h com lacunas e alternativa em tabela (FR-020, FR-029).

const SESSION = { expiresInMs: 60 * 60 * 1000 };
const TABLE = 'Cotações de compra e de venda nas últimas 24 horas';

const renderChart = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<ChartOrTable />, { session: SESSION, ...options });

type Screen = Awaited<ReturnType<typeof renderChart>>['screen'];

const curves = (screen: Screen) => [
  ...screen.container.querySelectorAll<SVGPathElement>('path.recharts-line-curve'),
];

/** Cada `M` do atributo `d` inicia um trecho contínuo da linha. */
const segmentsOf = (path: SVGPathElement) => (path.getAttribute('d') ?? '').split('M').length - 1;

const waitForChart = async (screen: Screen) => {
  // O primeiro uso baixa o chunk do Recharts sob demanda.
  await expect.poll(() => curves(screen).length, { timeout: 5000 }).toBe(2);
};

/** Um único ponto não forma linha: cada série mostra só o seu ponto. */
const dots = (screen: Screen) => screen.container.querySelectorAll('.recharts-line-dot').length;

const showTable = async (screen: Screen) => {
  await userEvent.click(screen.getByRole('button', { name: 'Ver como tabela' }));
  await expect.element(screen.getByLabelText(TABLE)).toBeVisible();
};

const bodyRows = (screen: Screen) => [
  ...screen.getByLabelText(TABLE).element().querySelectorAll<HTMLElement>('tbody tr'),
];

describe('gráfico da cotação', () => {
  it('144 pontos → séries compra e venda contínuas, com legenda textual', async () => {
    const { screen } = await renderChart();
    await waitForChart(screen);
    expect(curves(screen).map(segmentsOf)).toEqual([1, 1]);
    expect(screen.container.textContent).toContain('compra (linha contínua)');
    expect(screen.container.textContent).toContain('venda (linha tracejada)');
  });

  it('eixo de tempo em HH:mm (America/Sao_Paulo)', async () => {
    const { screen } = await renderChart();
    await waitForChart(screen);
    const ticks = [
      ...screen.container.querySelectorAll(
        '.recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value',
      ),
    ].map((tick) => tick.textContent);
    expect(ticks.length).toBeGreaterThan(0);
    ticks.forEach((tick) => {
      expect(tick).toMatch(/^\d{2}:\d{2}$/);
    });
  });

  it('lacuna → linhas interrompidas, sem interpolação', async () => {
    const { screen } = await renderChart({ scenarios: scenarios.historyWithGap() });
    await waitForChart(screen);
    expect(curves(screen).map(segmentsOf)).toEqual([2, 2]);
  });

  it('"Ver como tabela" alterna para a tabela com a lacuna sinalizada e volta ao gráfico', async () => {
    const { screen } = await renderChart({ scenarios: scenarios.historyWithGap() });
    await waitForChart(screen);
    const toTable = screen.getByRole('button', { name: 'Ver como tabela' });
    const toChart = screen.getByRole('button', { name: 'Ver como gráfico' });
    await expect.element(toTable).toHaveAttribute('aria-pressed', 'false');
    await expect.element(toChart).toHaveAttribute('aria-pressed', 'true');

    await showTable(screen);
    await expect.element(toTable).toHaveAttribute('aria-pressed', 'true');
    const rows = bodyRows(screen);
    expect(rows).toHaveLength(141);
    const gapRows = rows.filter((row) => row.textContent.startsWith('Sem registro'));
    expect(gapRows.map((row) => row.textContent)).toEqual(['Sem registro entre 13:10 e 13:50']);
    expect(curves(screen)).toHaveLength(0);

    await userEvent.click(toChart);
    await waitForChart(screen);
    await expect.element(toChart).toHaveAttribute('aria-pressed', 'true');
    await expect.element(toChart).toHaveFocus();
    await expect.element(screen.getByLabelText(TABLE)).not.toBeInTheDocument();
  });

  it('tabela formata os valores com formatMoney e horário HH:mm de dd/mm', async () => {
    const { screen } = await renderChart();
    await waitForChart(screen);
    await showTable(screen);
    const rows = bodyRows(screen);
    expect(rows).toHaveLength(144);
    expect(rows[0]?.textContent).toBe('13:20 de 29/10R$ 350.000,00R$ 500.000,00');
    expect(rows.at(-1)?.textContent).toBe('13:10 de 30/10R$ 351.430,00R$ 501.430,00');
  });

  it('tooltip mostra os valores exatos formatados', async () => {
    const { screen } = await renderChart();
    await waitForChart(screen);
    const surface = screen.container.querySelector<SVGSVGElement>('svg.recharts-surface');
    if (surface === null) throw new Error('gráfico sem superfície');
    await userEvent.hover(surface);
    const tooltipText = () =>
      screen.container.querySelector('.recharts-tooltip-wrapper')?.textContent ?? '';
    await expect.poll(tooltipText).toMatch(/Compra: R\$ 35\d\.\d{3},\d{2}/);
    expect(tooltipText()).toMatch(/Venda: R\$ 50\d\.\d{3},\d{2}/);
    expect(tooltipText()).toMatch(/^\d{2}:\d{2}/);
  });

  it('um único ponto → um ponto por série e tabela de uma linha', async () => {
    const { screen } = await renderChart({ scenarios: scenarios.singlePoint() });
    await expect.poll(() => dots(screen), { timeout: 5000 }).toBe(2);
    await showTable(screen);
    expect(bodyRows(screen)).toHaveLength(1);
    expect(bodyRows(screen)[0]?.textContent).toBe('13:10 de 30/10R$ 350.000,00R$ 500.000,00');
  });

  it('histórico vazio → mensagem, sem gráfico', async () => {
    const { screen } = await renderChart({ scenarios: scenarios.emptyHistory() });
    await expect.element(screen.getByText('Nenhum registro nas últimas 24 horas')).toBeVisible();
    expect(screen.container.querySelector('svg.recharts-surface')).toBeNull();
    await expect
      .element(screen.getByRole('button', { name: 'Ver como tabela' }))
      .not.toBeInTheDocument();
  });

  it('cotação indisponível não afeta o histórico', async () => {
    const { screen } = await renderChart({ scenarios: scenarios.quoteUnavailable() });
    await waitForChart(screen);
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
  });

  it('falha do histórico → aviso com tentar de novo do gráfico', async () => {
    const { screen } = await renderChart({
      scenarios: scenarios.internalError('GET /v1/quotes/history'),
    });
    await expect.poll(textOf(screen.getByRole('alert'))).toContain('Algo deu errado');
    await expect
      .element(screen.getByRole('button', { name: 'Tentar de novo: gráfico' }))
      .toBeVisible();
  });
});
