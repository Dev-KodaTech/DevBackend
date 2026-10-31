import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { formatMoney, formatTime } from '../../../src/domain/format';
import type { BlockState } from '../../../src/interface/queries/block-state';
import { useCurrentQuote } from '../../../src/interface/queries/use-current-quote';
import { usePositions } from '../../../src/interface/queries/use-positions';
import type { Quote } from '../../../src/domain/models';
import { countRequests, scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';
import { worker } from '../support/worker';

// SC-010: cotação reconsultada a cada 60 s com a aba visível; estados current | stale | unavailable.

const SESSION = { expiresInMs: 60 * 60 * 1000 };

const describeState = (state: BlockState<Quote>): string => {
  switch (state.status) {
    case 'loading':
      return 'loading';
    case 'current':
    case 'stale':
      return `${state.status} compra=${formatMoney(state.data.buyPrice)} venda=${formatMoney(state.data.sellPrice)} às ${formatTime(state.data.quotedAt)}${state.status === 'stale' ? ` erro=${state.error.kind}` : ''}`;
    case 'unavailable':
      return `unavailable erro=${state.error.kind}`;
  }
};

function QuoteProbe() {
  const { state, refresh } = useCurrentQuote();
  usePositions();
  return (
    <div>
      <p data-testid="quote">{describeState(state)}</p>
      <button type="button" onClick={refresh}>
        Atualizar
      </button>
    </div>
  );
}

const renderProbe = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<QuoteProbe />, { session: SESSION, ...options });

type Screen = Awaited<ReturnType<typeof renderProbe>>['screen'];

const quoteText = (screen: Screen) => () => screen.getByTestId('quote').query()?.textContent ?? '';

const CURRENT = 'current compra=R$ 350.000,00 venda=R$ 500.000,00 às 13:10';

const setHidden = (isHidden: boolean) => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => (isHidden ? 'hidden' : 'visible'),
  });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => isHidden });
  document.dispatchEvent(new Event('visibilitychange'));
};

const quoteCalls = () => countRequests('GET /v1/quotes/current');

afterEach(() => {
  vi.useRealTimers();
  // Remove as propriedades próprias e volta aos getters reais do Document.
  Reflect.deleteProperty(document, 'visibilityState');
  Reflect.deleteProperty(document, 'hidden');
});

describe('useCurrentQuote', () => {
  it('loading enquanto a primeira consulta não volta', async () => {
    const { screen } = await renderProbe({
      scenarios: scenarios.neverResponds('GET /v1/quotes/current'),
    });
    await expect.poll(quoteText(screen)).toBe('loading');
  });

  it('current com compra, venda e horário da cotação', async () => {
    const { screen } = await renderProbe();
    await expect.poll(quoteText(screen)).toBe(CURRENT);
  });

  it('10 min com a aba visível → ao menos 9 chamadas à cotação', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const { screen } = await renderProbe();
    await expect.poll(quoteText(screen)).toBe(CURRENT);
    const base = quoteCalls();

    for (let minute = 1; minute <= 10; minute += 1) {
      vi.advanceTimersByTime(60_000);
      await expect.poll(quoteCalls).toBe(base + minute);
    }
    expect(quoteCalls() - base).toBeGreaterThanOrEqual(9);
  });

  it('aba oculta interrompe o intervalo', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const { screen } = await renderProbe();
    await expect.poll(quoteText(screen)).toBe(CURRENT);

    setHidden(true);
    const base = quoteCalls();
    vi.advanceTimersByTime(10 * 60_000);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(quoteCalls()).toBe(base);
  });

  it('falha após sucesso → stale mantendo os valores anteriores e o erro', async () => {
    const { screen } = await renderProbe();
    await expect.poll(quoteText(screen)).toBe(CURRENT);

    worker.use(...scenarios.quoteUnavailable());
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar' }));

    await expect
      .poll(quoteText(screen))
      .toBe('stale compra=R$ 350.000,00 venda=R$ 500.000,00 às 13:10 erro=QuoteUnavailable');
  });

  it('falha sem dado anterior → unavailable', async () => {
    const { screen } = await renderProbe({ scenarios: scenarios.quoteUnavailable() });
    await expect.poll(quoteText(screen)).toBe('unavailable erro=QuoteUnavailable');
  });

  it('refresh() consulta imediatamente', async () => {
    const { screen } = await renderProbe();
    await expect.poll(quoteText(screen)).toBe(CURRENT);
    const base = quoteCalls();

    worker.use(...scenarios.quoteChangesTo520k());
    await userEvent.click(screen.getByRole('button', { name: 'Atualizar' }));

    await expect.poll(quoteCalls).toBe(base + 1);
    await expect.poll(quoteText(screen)).toContain('venda=R$ 520.000,00 às 13:11');
  });

  it('cada cotação nova reconsulta a posição', async () => {
    const { screen } = await renderProbe();
    await expect.poll(quoteText(screen)).toBe(CURRENT);
    await expect.poll(() => countRequests('GET /v1/investments')).toBeGreaterThanOrEqual(1);
    const positions = countRequests('GET /v1/investments');

    await userEvent.click(screen.getByRole('button', { name: 'Atualizar' }));

    await expect.poll(() => countRequests('GET /v1/investments')).toBe(positions + 1);
  });
});
