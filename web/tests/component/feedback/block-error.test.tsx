import { describe, expect, it, vi } from 'vitest';
import { API_ERROR_KINDS } from '../../../src/application/api-error';
import { BlockError } from '../../../src/interface/components/feedback/block-error';
import { hasRetryAction } from '../../../src/interface/errors/api-error-messages';
import { sampleError, TECHNICAL_TERMS } from '../../support/api-errors';
import { renderWithProviders } from '../support/render';

describe('BlockError', () => {
  it.each(API_ERROR_KINDS)('%s: mensagem pt-BR sem detalhes técnicos (SC-005)', async (kind) => {
    const { screen } = await renderWithProviders(
      <BlockError error={sampleError(kind)} blockName="saldo" onRetry={() => undefined} />,
    );
    const alert = screen.getByRole('alert');
    await expect.element(alert).toBeVisible();
    const text = alert.element().textContent;
    expect(text.trim()).not.toBe('');
    for (const term of TECHNICAL_TERMS) expect(text).not.toContain(term);

    const retry = screen.getByRole('button', { name: 'Tentar de novo: saldo' });
    if (hasRetryAction(kind)) await expect.element(retry).toBeVisible();
    else expect(retry.query()).toBeNull();
  });

  it('clique em "Tentar de novo" chama onRetry uma vez', async () => {
    const onRetry = vi.fn();
    const { screen } = await renderWithProviders(
      <BlockError error={{ kind: 'NetworkError' }} blockName="posição" onRetry={onRetry} />,
    );
    await screen.getByRole('button', { name: 'Tentar de novo: posição' }).click();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('sem onRetry não há botão, mesmo em erro com ação', async () => {
    const { screen } = await renderWithProviders(
      <BlockError error={{ kind: 'InternalError' }} blockName="volume" />,
    );
    await expect.element(screen.getByRole('alert')).toBeVisible();
    expect(screen.getByRole('button').query()).toBeNull();
  });

  it('EmailAlreadyRegistered oferece atalho para /login', async () => {
    const { screen } = await renderWithProviders(
      <BlockError error={{ kind: 'EmailAlreadyRegistered' }} blockName="cadastro" />,
    );
    await expect
      .element(screen.getByRole('link', { name: 'Entrar' }))
      .toHaveAttribute('href', '/login');
  });
});
