import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { CREDENTIALS } from '../../msw/fixtures';
import { countRequests } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';

// US1 cenário 12 (FR-008): a sessão expira com a prévia de compra aberta.

afterEach(() => {
  vi.useRealTimers();
});

describe('expiração com a prévia aberta', () => {
  it('no instante exato fecha o diálogo e vai para o login, sem enviar a compra', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: ['setTimeout', 'clearTimeout', 'Date'],
    });
    const { screen, app } = await renderWithProviders(null, {
      session: { expiresInMs: 10_000 },
      initialPath: '/compra',
    });
    const previewButton = screen.getByRole('button', { name: 'Ver prévia' });
    const dialog = screen.getByRole('dialog', { name: 'Prévia da compra' });
    await expect.element(previewButton).toBeEnabled();
    await userEvent.fill(screen.getByLabelText('Valor (R$)'), '500,00');
    await userEvent.click(previewButton);
    await expect.element(dialog).toBeVisible();

    // Abrir a prévia consumiu tempo real (shouldAdvanceTime): mede o que falta até o prazo.
    const { expiresAt } = JSON.parse(sessionStorage.getItem('session') ?? '{}') as {
      expiresAt: number;
    };
    await vi.advanceTimersByTimeAsync(expiresAt - Date.now() - 50);
    expect(app.router.state.location.pathname).toBe('/compra');
    await expect.element(dialog).toBeVisible();

    await vi.advanceTimersByTimeAsync(50);
    await expect.poll(() => app.router.state.location.pathname).toBe('/login');
    expect(app.router.state.location.search).toEqual({ reason: 'expired', redirect: '/compra' });
    await expect.element(dialog).not.toBeInTheDocument();
    expect(app.router.state.location.href).toBe('/login?reason=expired&redirect=%2Fcompra');
    expect(countRequests('POST /v1/purchases')).toBe(0);

    vi.useRealTimers();
    await userEvent.fill(screen.getByLabelText('E-mail'), CREDENTIALS.email);
    await userEvent.fill(screen.getByLabelText('Senha', { exact: true }), CREDENTIALS.password);
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await expect.poll(() => app.router.state.location.pathname).toBe('/compra');
    await expect.element(screen.getByLabelText('Valor (R$)')).toHaveValue('');
    await expect.element(dialog).not.toBeInTheDocument();
    expect(countRequests('POST /v1/purchases')).toBe(0);
  });
});
