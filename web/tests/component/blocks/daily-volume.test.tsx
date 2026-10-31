import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { DailyVolume } from '../../../src/interface/components/blocks/daily-volume';
import { scenarios } from '../../msw/scenarios';
import { getRequestLog, renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const renderVolume = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<DailyVolume />, { session: SESSION, ...options });

describe('volume do dia', () => {
  it('mostra comprados, vendidos e a data em dd/mm/aaaa', async () => {
    const { screen } = await renderVolume();
    await expect.element(screen.getByText('0,00300000 BTC comprados')).toBeVisible();
    await expect.element(screen.getByText('0,00050000 BTC vendidos')).toBeVisible();
    expect(screen.container.textContent).toContain('30/10/2026');
  });

  it('volume zero → 0,00000000 BTC', async () => {
    const { screen } = await renderVolume({ scenarios: scenarios.zeroVolume() });
    await expect.element(screen.getByText('0,00000000 BTC comprados')).toBeVisible();
    await expect.element(screen.getByText('0,00000000 BTC vendidos')).toBeVisible();
  });

  it('erro → aviso com tentar de novo só deste bloco', async () => {
    const { screen } = await renderVolume({
      scenarios: scenarios.internalError('GET /v1/volume/daily'),
    });
    await expect.poll(textOf(screen.getByRole('alert'))).toContain('Algo deu errado');

    worker.resetHandlers();
    const before = getRequestLog().length;
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo: volume do dia' }));

    await expect.element(screen.getByText('0,00300000 BTC comprados')).toBeVisible();
    expect(
      getRequestLog()
        .slice(before)
        .map((entry) => entry.route),
    ).toEqual(['GET /v1/volume/daily']);
  });
});
