import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { sortNewestFirst } from '../../../src/domain/statement-order';
import { statementResponse } from '../../../src/infrastructure/schemas';
import { StatementList } from '../../../src/interface/components/blocks/statement-list';
import { statementDefault } from '../../msw/fixtures';
import { renderWithProviders } from '../support/render';

// US8 (P2): movimentações com tipo em português, data/hora BRT e BTC/cotação só onde se
// aplicam (FR-042, FR-043, SC-006).

const CAPTION = 'Movimentações, da mais recente para a mais antiga';
const COLUMNS = ['Tipo', 'Data e hora', 'Valor', 'Quantidade de BTC', 'Cotação'];

const renderList = () =>
  renderWithProviders(
    <StatementList entries={sortNewestFirst(statementResponse.parse(statementDefault).entries)} />,
  );

type Screen = Awaited<ReturnType<typeof renderList>>['screen'];

const table = (screen: Screen) => screen.getByRole('grid', { name: CAPTION });
const cards = (screen: Screen) => screen.getByRole('list', { name: CAPTION });
const hiddenAncestor = (element: Element) => element.closest('[aria-hidden="true"]');

afterEach(async () => {
  await page.viewport(1280, 800);
});

describe('StatementList', () => {
  it('≥ 768 px: tabela com cabeçalhos, mais recente primeiro, tipos em português', async () => {
    await page.viewport(1280, 800);
    const { screen } = await renderList();

    await expect.element(table(screen)).toBeVisible();
    expect(table(screen).element().tagName).toBe('TABLE');
    for (const column of COLUMNS) {
      await expect.element(screen.getByRole('columnheader', { name: column })).toBeVisible();
    }

    const rows = [...table(screen).element().querySelectorAll('tbody tr')].map(
      (row) => row.textContent,
    );
    expect(rows).toEqual([
      'Depósito30/10/2026 09:00R$ 70,00—não se aplica—não se aplica',
      'Reinvestimento28/10/2026 12:00R$ 130,000,00040857 BTCR$ 318.181,82',
      'Resgate28/10/2026 12:00R$ 200,000,00057143 BTCR$ 350.000,00',
      'Depósito26/10/2026 09:00R$ 50,00—não se aplica—não se aplica',
      'Compra25/10/2026 10:00R$ 240,000,00085714 BTCR$ 353.535,35',
      'Compra20/10/2026 10:00R$ 500,000,00157142 BTCR$ 318.181,82',
      'Depósito20/10/2026 09:00R$ 1.000,00—não se aplica—não se aplica',
    ]);

    // Só a tabela chega ao leitor de tela.
    expect(cards(screen).query()).toBeNull();
    const hiddenCards = screen.getByRole('list', { name: CAPTION, includeHidden: true });
    expect(hiddenAncestor(hiddenCards.element())).not.toBeNull();
    expect(hiddenAncestor(table(screen).element())).toBeNull();
  });

  it('"—" do depósito é visual; o leitor de tela ouve "não se aplica"', async () => {
    const { screen } = await renderList();
    await expect.element(table(screen)).toBeVisible();
    const depositRow = table(screen).element().querySelector('tbody tr');
    // Ícones de tipo também são `aria-hidden`, mas sem texto: só os "—" interessam aqui.
    const dashes = [...(depositRow?.querySelectorAll('[aria-hidden="true"]') ?? [])]
      .map((element) => element.textContent)
      .filter((text) => text !== '');
    expect(dashes).toEqual(['—', '—']);
    const hiddenTexts = [...(depositRow?.querySelectorAll('.sr-only') ?? [])].map(
      (element) => element.textContent,
    );
    expect(hiddenTexts).toEqual(['não se aplica', 'não se aplica']);
  });

  it('< 768 px: cartões na mesma ordem, sem tabela para o leitor de tela e sem rolagem horizontal', async () => {
    await page.viewport(360, 800);
    const { screen } = await renderList();

    await expect.element(cards(screen)).toBeVisible();
    const items = cards(screen).getByRole('listitem').elements();
    expect(items).toHaveLength(7);
    expect(items[0]?.textContent).toContain('Depósito');
    expect(items[0]?.textContent).toContain('30/10/2026 09:00');
    expect(items[0]?.textContent).toContain('Quantidade de BTC—não se aplica');
    expect(items[1]?.textContent).toContain('Reinvestimento');
    expect(items[1]?.textContent).toContain('Quantidade de BTC0,00040857 BTC');
    expect(items[1]?.textContent).toContain('CotaçãoR$ 318.181,82');
    expect(items[6]?.textContent).toContain('ValorR$ 1.000,00');

    const tableElement = document.querySelector('table');
    expect(tableElement).not.toBeNull();
    expect(hiddenAncestor(tableElement as Element)).not.toBeNull();
    expect(hiddenAncestor(cards(screen).element())).toBeNull();

    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      document.documentElement.clientWidth,
    );
  });
});
