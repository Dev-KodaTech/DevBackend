import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { RecentEntries } from '../../../src/interface/components/blocks/recent-entries';
import { statementDefault } from '../../msw/fixtures';
import { scenarios } from '../../msw/scenarios';
import { getRequestLog, renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const renderEntries = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<RecentEntries />, { session: SESSION, ...options });

type Screen = Awaited<ReturnType<typeof renderEntries>>['screen'];

const items = (screen: Screen) =>
  [...screen.container.querySelectorAll('li')].map((item) => item.textContent);

describe('últimas movimentações', () => {
  it('7 movimentações → as 5 mais recentes, da mais nova para a mais antiga, e "Ver extrato"', async () => {
    const { screen } = await renderEntries();
    await expect.poll(() => items(screen)).toHaveLength(5);
    expect(items(screen)).toEqual([
      'Depósito30/10/2026 09:00R$ 70,00',
      'Reinvestimento28/10/2026 12:00R$ 130,00',
      'Resgate28/10/2026 12:00R$ 200,00',
      'Depósito26/10/2026 09:00R$ 50,00',
      'Compra25/10/2026 10:00R$ 240,00',
    ]);
    await expect
      .element(screen.getByRole('link', { name: 'Ver extrato' }))
      .toHaveAttribute('href', '/extrato');
  });

  it('até 5 movimentações → todas, com o atalho para o Extrato', async () => {
    const { screen } = await renderEntries({
      scenarios: scenarios.respondWith('GET /v1/statement', {
        ...statementDefault,
        entries: statementDefault.entries.slice(0, 3),
      }),
    });
    await expect.poll(() => items(screen)).toHaveLength(3);
    expect(items(screen)[0]).toBe('Compra25/10/2026 10:00R$ 240,00');
    await expect.element(screen.getByRole('link', { name: 'Ver extrato' })).toBeVisible();
  });

  it('sem movimentações → mensagem e atalho para o Depósito', async () => {
    const { screen } = await renderEntries({ scenarios: scenarios.emptyStatement() });
    await expect
      .element(screen.getByText('Nenhuma movimentação nos últimos 90 dias'))
      .toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: 'Fazer um depósito' }))
      .toHaveAttribute('href', '/deposito');
  });

  it('erro → aviso com tentar de novo só deste bloco', async () => {
    const { screen } = await renderEntries({
      scenarios: scenarios.internalError('GET /v1/statement'),
    });
    await expect.poll(textOf(screen.getByRole('alert'))).toContain('Algo deu errado');

    worker.resetHandlers();
    const before = getRequestLog().length;
    await userEvent.click(
      screen.getByRole('button', { name: 'Tentar de novo: últimas movimentações' }),
    );

    await expect.poll(() => items(screen)).toHaveLength(5);
    expect(
      getRequestLog()
        .slice(before)
        .map((entry) => entry.route),
    ).toEqual(['GET /v1/statement']);
  });
});
