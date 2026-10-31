import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { PositionList } from '../../../src/interface/components/blocks/position-list';
import { positionsResponse } from '../../../src/infrastructure/schemas';
import { positionAB, positionAllDirections } from '../../msw/fixtures';
import { renderWithProviders } from '../support/render';
import { textOf } from '../support/text';

// US6 (P2): lista FIFO com os valores da API, direção por texto e totais exatos
// (FR-028 a FR-031, SC-006).

const TABLE_CAPTION = 'Investimentos ativos, do mais antigo para o mais recente';
const COLUMNS = [
  'Data da compra',
  'Valor investido',
  'Quantidade de BTC',
  'Cotação na compra',
  'Variação',
  'Valor bruto atual',
];

const renderList = (fixture: unknown) =>
  renderWithProviders(<PositionList position={positionsResponse.parse(fixture)} />);

type Screen = Awaited<ReturnType<typeof renderList>>['screen'];

const table = (screen: Screen) => screen.getByRole('grid', { name: TABLE_CAPTION });
const cards = (screen: Screen) => screen.getByRole('list', { name: TABLE_CAPTION });
const hiddenAncestor = (element: Element) => element.closest('[aria-hidden="true"]');

afterEach(async () => {
  await page.viewport(1280, 800);
});

describe('PositionList', () => {
  it('≥ 768 px: tabela com cabeçalhos, A antes de B e os seis campos da API', async () => {
    await page.viewport(1280, 800);
    const { screen } = await renderList(positionAB);

    await expect.element(table(screen)).toBeVisible();
    expect(table(screen).element().tagName).toBe('TABLE');
    for (const column of COLUMNS) {
      await expect.element(screen.getByRole('columnheader', { name: column })).toBeVisible();
    }

    const rows = table(screen).element().querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    const [rowA, rowB] = [...rows].map((row) => row.textContent);
    expect(rowA).toContain('20/10/2026');
    expect(rowA).toContain('R$ 500,00');
    expect(rowA).toContain('0,00157142 BTC');
    expect(rowA).toContain('R$ 318.181,82');
    expect(rowA).toContain('+10,00%');
    expect(rowA).toContain('alta');
    expect(rowA).toContain('R$ 550,00');
    expect(rowB).toContain('25/10/2026');
    expect(rowB).toContain('R$ 240,00');
    expect(rowB).toContain('0,00085714 BTC');
    expect(rowB).toContain('R$ 353.535,35');
    expect(rowB).toContain('−1,00%');
    expect(rowB).toContain('queda');
    expect(rowB).toContain('R$ 300,00');

    // Só a tabela chega ao leitor de tela.
    expect(cards(screen).query()).toBeNull();
    const hiddenCards = screen.getByRole('list', { name: TABLE_CAPTION, includeHidden: true });
    expect(hiddenAncestor(hiddenCards.element())).not.toBeNull();
    expect(hiddenAncestor(table(screen).element())).toBeNull();
  });

  it('< 768 px: lista de cartões, sem tabela para o leitor de tela e sem rolagem horizontal', async () => {
    await page.viewport(360, 800);
    const { screen } = await renderList(positionAB);

    await expect.element(cards(screen)).toBeVisible();
    const items = cards(screen).getByRole('listitem').elements();
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('20/10/2026');
    expect(items[0]?.textContent).toContain('Cotação na compraR$ 318.181,82');
    expect(items[0]?.textContent).toContain('Variação+10,00%alta');
    expect(items[1]?.textContent).toContain('25/10/2026');
    expect(items[1]?.textContent).toContain('Valor bruto atualR$ 300,00');

    const tableElement = document.querySelector('table');
    expect(tableElement).not.toBeNull();
    expect(hiddenAncestor(tableElement as Element)).not.toBeNull();
    expect(hiddenAncestor(cards(screen).element())).toBeNull();

    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  });

  it('variações com sinal e texto: +10,00% alta, −1,00% queda, 0,00% estável', async () => {
    const { screen } = await renderList(positionAllDirections);
    await expect.element(table(screen)).toBeVisible();
    const rows = [...table(screen).element().querySelectorAll('tbody tr')].map(
      (row) => row.textContent,
    );
    expect(rows[0]).toContain('+10,00%alta');
    expect(rows[1]).toContain('−1,00%queda');
    expect(rows[2]).toContain('0,00%estável');
  });

  it('rodapé com os totais exatos e sem percentual', async () => {
    const { screen } = await renderList(positionAB);
    const totals = screen.getByRole('region', { name: 'Totais da posição' });
    await expect.element(totals).toBeVisible();
    const text = textOf(totals)();
    expect(text).toContain('Total investidoR$ 740,00');
    expect(text).toContain('Valor bruto atualR$ 850,00');
    expect(text).toContain('Resultado+R$ 110,00');
    expect(text).not.toContain('%');
  });

  it('horário da cotação da posição e explicação do spread (FR-031)', async () => {
    const { screen } = await renderList(positionAB);
    await expect.poll(textOf(screen.getByRole('status'))).toContain('spread');
    expect(screen.container.textContent).toContain('Cotação de compra às 13:10');
  });
});
