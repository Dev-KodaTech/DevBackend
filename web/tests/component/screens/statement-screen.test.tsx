import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { countRequests, scenarios } from '../../msw/scenarios';
import { getRequestLog, renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

// US8 (P2): Extrato com período padrão de 90 dias, filtro por data na URL, período
// efetivamente consultado e erro de intervalo da API junto ao filtro (FR-040 a FR-044).

const SESSION = { expiresInMs: 60 * 60 * 1000 };
const INVALID_RANGE =
  'Intervalo inválido: a data inicial não pode ser depois da final e o período não pode passar de 366 dias';
const INVALID_DATE = 'Informe uma data válida (dd/mm/aaaa)';

const renderStatement = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, { session: SESSION, initialPath: '/extrato', ...options });

type Screen = Awaited<ReturnType<typeof renderStatement>>['screen'];

const main = (screen: Screen) => textOf(screen.getByRole('main'));
const filterForm = (screen: Screen) => screen.getByRole('search', { name: 'Filtro do extrato' });
const dateGroup = (screen: Screen, label: string) =>
  filterForm(screen).getByRole('group', { name: label });
const applyButton = (screen: Screen) => screen.getByRole('button', { name: 'Aplicar filtro' });

/** Digita `ddmmaaaa` nos segmentos do DateField (o foco avança sozinho). */
const typeDate = async (screen: Screen, label: string, digits: string) => {
  await userEvent.click(dateGroup(screen, label).getByRole('spinbutton').first());
  await userEvent.keyboard(digits);
};

/** Search params da última chamada a `GET /v1/statement`. */
const lastStatementParams = () => {
  const calls = getRequestLog().filter((entry) => entry.route === 'GET /v1/statement');
  const last = calls.at(-1);
  return last === undefined ? undefined : Object.fromEntries(new URL(last.url).searchParams);
};

const rowTypes = (screen: Screen) => () =>
  [...(screen.getByRole('main').element().querySelectorAll('table tbody tr') ?? [])].map(
    (row) => row.querySelector('td, th')?.textContent ?? '',
  );

describe('StatementScreen', () => {
  it('cenários 1–3: sem filtro → período da API em dd/mm/aaaa e 7 movimentações da mais recente para a mais antiga', async () => {
    const { screen } = await renderStatement();
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Extrato' })).toBeVisible();
    expect(document.title).toBe('Extrato · Bitcoins');

    await expect.poll(main(screen)).toContain('Período consultado: 01/08/2026 a 30/10/2026');
    expect(lastStatementParams()).toStrictEqual({});
    await expect
      .poll(rowTypes(screen))
      .toEqual([
        'Depósito',
        'Reinvestimento',
        'Resgate',
        'Depósito',
        'Compra',
        'Compra',
        'Depósito',
      ]);
  });

  it('cenário 4: só a data inicial → requisição só com `from` e período da resposta; URL atualizada', async () => {
    const { screen, app } = await renderStatement();
    await expect.poll(main(screen)).toContain('01/08/2026 a 30/10/2026');

    await typeDate(screen, 'Data inicial', '30092026');
    await userEvent.click(applyButton(screen));

    await expect.poll(main(screen)).toContain('Período consultado: 30/09/2026 a 30/10/2026');
    expect(lastStatementParams()).toStrictEqual({ from: '2026-09-30' });
    expect(app.router.state.location.search).toEqual({ from: '2026-09-30' });
  });

  it('cenário 5: só a data final → requisição só com `to`; o período exibido é o da resposta, não o digitado', async () => {
    const { screen } = await renderStatement();
    await expect.poll(main(screen)).toContain('01/08/2026 a 30/10/2026');

    worker.use(
      ...scenarios.respondWith('GET /v1/statement', {
        from: '2026-07-18',
        to: '2026-10-15',
        entries: [],
      }),
    );
    await typeDate(screen, 'Data final', '15102026');
    await userEvent.click(applyButton(screen));

    await expect.poll(main(screen)).toContain('Período consultado: 18/07/2026 a 15/10/2026');
    expect(lastStatementParams()).toStrictEqual({ to: '2026-10-15' });
  });

  it('cenário 6: `invalidDateRange` → mensagem junto ao filtro e lista anterior com seu período', async () => {
    const { screen } = await renderStatement();
    await expect.poll(rowTypes(screen)).toHaveLength(7);

    worker.use(...scenarios.invalidDateRange());
    await typeDate(screen, 'Data inicial', '30102026');
    await typeDate(screen, 'Data final', '01012026');
    await userEvent.click(applyButton(screen));

    await expect.poll(textOf(filterForm(screen).getByRole('alert'))).toBe(INVALID_RANGE);
    expect(lastStatementParams()).toStrictEqual({ from: '2026-10-30', to: '2026-01-01' });
    expect(main(screen)()).toContain('Período consultado: 01/08/2026 a 30/10/2026');
    expect(rowTypes(screen)()).toHaveLength(7);
  });

  it('cenário 7: data incompleta → erro de formato junto ao campo e nenhuma requisição', async () => {
    const { screen } = await renderStatement();
    await expect.poll(rowTypes(screen)).toHaveLength(7);
    const before = countRequests('GET /v1/statement');

    await typeDate(screen, 'Data inicial', '3009');
    await userEvent.click(applyButton(screen));

    await expect.poll(textOf(filterForm(screen))).toContain(INVALID_DATE);
    expect(countRequests('GET /v1/statement')).toBe(before);
    expect(main(screen)()).toContain('01/08/2026 a 30/10/2026');
  });

  it('cenário 8: período sem movimentações → mensagem de lista vazia e o período', async () => {
    const { screen } = await renderStatement({ scenarios: scenarios.emptyStatement() });
    await expect.poll(main(screen)).toContain('Nenhuma movimentação no período');
    expect(main(screen)()).toContain('Período consultado: 01/08/2026 a 30/10/2026');
    expect(screen.getByRole('main').element().querySelector('table')).toBeNull();
  });

  it('deep link `?from=2026-09-30` reaplica o filtro e preenche o campo; "Limpar" volta ao padrão', async () => {
    const { screen, app } = await renderStatement({ initialPath: '/extrato?from=2026-09-30' });
    await expect.poll(main(screen)).toContain('Período consultado: 30/09/2026 a 30/10/2026');
    expect(lastStatementParams()).toStrictEqual({ from: '2026-09-30' });
    await expect.poll(textOf(dateGroup(screen, 'Data inicial'))).toContain('30/09/2026');

    await userEvent.click(screen.getByRole('button', { name: 'Limpar' }));

    await expect.poll(main(screen)).toContain('Período consultado: 01/08/2026 a 30/10/2026');
    expect(lastStatementParams()).toStrictEqual({});
    expect(app.router.state.location.search).toEqual({});
    expect(textOf(dateGroup(screen, 'Data inicial'))()).not.toContain('30/09/2026');
  });

  it('falha sem dado anterior → erro de bloco com tentar de novo', async () => {
    const { screen } = await renderStatement({
      scenarios: scenarios.internalError('GET /v1/statement'),
    });
    await expect
      .element(screen.getByRole('button', { name: 'Tentar de novo: extrato' }))
      .toBeVisible();
    expect(main(screen)()).not.toContain('Período consultado');
  });
});
