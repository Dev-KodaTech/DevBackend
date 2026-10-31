import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { money } from '../../../src/domain/money';
import { PreviewDialog } from '../../../src/interface/components/blocks/preview-dialog';
import { useCurrentQuote } from '../../../src/interface/queries/use-current-quote';
import { scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';
import { textOf } from '../support/text';
import { worker } from '../support/worker';

// FR-025, FR-048, FR-050, FR-051: prévia de compra em diálogo modal, recalculada a cada cotação.

const SESSION = { expiresInMs: 60 * 60 * 1000 };

function PreviewHarness({ onConfirm }: { onConfirm: () => void }) {
  const { state, refresh } = useCurrentQuote();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <main>
      <p data-testid="quote-status">{state.status}</p>
      <button type="button" onClick={() => setIsOpen(true)}>
        Abrir prévia
      </button>
      <button type="button" onClick={refresh}>
        Atualizar cotação
      </button>
      <PreviewDialog
        kind="buy"
        isOpen={isOpen}
        amount={money(50_000n)}
        quote={state}
        onConfirm={onConfirm}
        onCancel={() => setIsOpen(false)}
        isPending={false}
      />
    </main>
  );
}

const renderPreview = async (onConfirm = vi.fn()) => {
  const rendered = await renderWithProviders(<PreviewHarness onConfirm={onConfirm} />, {
    session: SESSION,
  });
  const { screen } = rendered;
  await expect.poll(textOf(screen.getByTestId('quote-status'))).toBe('current');
  await userEvent.click(screen.getByRole('button', { name: 'Abrir prévia' }));
  return { ...rendered, onConfirm };
};

type Screen = Awaited<ReturnType<typeof renderPreview>>['screen'];

const dialog = (screen: Screen) => screen.getByRole('dialog', { name: 'Prévia da compra' });
const refreshQuote = (screen: Screen) =>
  // O diálogo modal torna o resto da página inerte; o refresh vem de fora, como o intervalo.
  screen
    .getByRole('button', { name: 'Atualizar cotação', includeHidden: true })
    .element() as HTMLButtonElement;

describe('PreviewDialog', () => {
  it('abre como diálogo modal com título, foco dentro e Esc cancela devolvendo o foco', async () => {
    const { screen } = await renderPreview();
    await expect.element(dialog(screen)).toBeVisible();
    await expect
      .element(dialog(screen).getByRole('heading', { name: 'Prévia da compra' }))
      .toBeVisible();
    expect(dialog(screen).element().contains(document.activeElement)).toBe(true);

    await userEvent.keyboard('{Escape}');

    await expect.element(dialog(screen)).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'Abrir prévia' })).toHaveFocus();
  });

  it('exibe valor, cotação com horário, estimativa não vinculante e o aviso de FR-025', async () => {
    const { screen } = await renderPreview();
    const text = textOf(dialog(screen));
    await expect.poll(text).toContain('ValorR$ 500,00');
    expect(text()).toContain('Cotação de vendaR$ 500.000,00 (13:10)');
    expect(text()).toContain('Quantidade estimada0,00100000 BTC (Estimativa, não vinculante)');
    expect(text()).toContain(
      'A compra usará a cotação do momento da confirmação; o resultado pode diferir levemente',
    );
  });

  it('cotação nova → estimativa e horário mudam sem ação do cliente (FR-048)', async () => {
    const { screen } = await renderPreview();
    await expect.poll(textOf(dialog(screen))).toContain('0,00100000 BTC');

    worker.use(...scenarios.quoteChangesTo520k());
    refreshQuote(screen).click();

    await expect.poll(textOf(dialog(screen))).toContain('R$ 520.000,00 (13:11)');
    expect(textOf(dialog(screen))()).toContain('0,00096153 BTC');
  });

  // Com uma cotação já obtida, a falha da atualização leva a `stale`, não a `unavailable`.
  it.each([
    ['QuoteUnavailable', scenarios.quoteUnavailable()],
    ['InternalError', scenarios.internalError()],
  ])('atualização falha com %s → cotação stale e o diálogo fecha (FR-050)', async (_, handlers) => {
    const { screen } = await renderPreview();
    await expect.element(dialog(screen)).toBeVisible();

    worker.use(...handlers);
    refreshQuote(screen).click();

    await expect.poll(textOf(screen.getByTestId('quote-status'))).toBe('stale');
    await expect.element(dialog(screen)).not.toBeInTheDocument();
  });

  it('"Confirmar" duas vezes → onConfirm uma vez e botão desabilitado (FR-051)', async () => {
    const { screen, onConfirm } = await renderPreview();
    const confirm = dialog(screen).getByRole('button', { name: 'Confirmar' });
    await userEvent.dblClick(confirm);
    await expect.element(confirm).toBeDisabled();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
