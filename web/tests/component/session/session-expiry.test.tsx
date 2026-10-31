import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { moneyFromDecimalString } from '../../../src/domain/money';
import { toMutationFn, toQueryFn } from '../../../src/interface/queries/result-bridge';
import { queryKeys } from '../../../src/interface/queries/query-keys';
import { CREDENTIALS } from '../../msw/fixtures';
import { countRequests, scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';

/** Relógio controlado: o tempo só anda quando o teste manda (sem disparar timers). */
const manualClock = () => {
  let current = Date.now();
  return {
    now: () => current,
    advance: (ms: number) => {
      current += ms;
    },
  };
};

const becomeVisible = () => {
  document.dispatchEvent(new Event('visibilitychange'));
};

const expectExpiredFlow = async (
  app: Awaited<ReturnType<typeof renderWithProviders>>['app'],
  { reason, redirect }: { reason: string; redirect: string },
) => {
  await expect.poll(() => app.router.state.location.pathname).toBe('/login');
  expect(app.router.state.location.search).toEqual({ reason, redirect });
  expect(sessionStorage.getItem('session')).toBeNull();
  expect(app.queryClient.getQueryCache().getAll()).toHaveLength(0);
};

afterEach(() => {
  vi.useRealTimers();
});

describe('expiração da sessão', () => {
  it('pelo timer: no instante exato vai para /login?reason=expired&redirect=<tela>', async () => {
    vi.useFakeTimers({
      shouldAdvanceTime: true,
      toFake: ['setTimeout', 'clearTimeout', 'Date'],
    });
    const { screen, app } = await renderWithProviders(null, {
      session: { expiresInMs: 10_000 },
      initialPath: '/extrato',
    });
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Extrato' })).toBeVisible();
    app.queryClient.setQueryData(queryKeys.balance, { balance: { cents: 99_999n } });

    // Com `shouldAdvanceTime`, o render já consumiu parte dos 10 s: mede o que resta da sessão
    // em vez de supor que o render foi instantâneo (sob carga, passava de 1 s).
    const { expiresAt } = JSON.parse(sessionStorage.getItem('session') ?? '{}') as {
      expiresAt: number;
    };
    await vi.advanceTimersByTimeAsync(expiresAt - Date.now() - 1_000);
    expect(app.router.state.location.pathname).toBe('/extrato');
    expect(app.sessionController.isActive()).toBe(true);

    await vi.advanceTimersByTimeAsync(1_000);
    await expectExpiredFlow(app, { reason: 'expired', redirect: '/extrato' });
    await expect
      .element(screen.getByText('Sua sessão expirou. Entre novamente para continuar.'))
      .toBeVisible();
  });

  it('visibilitychange após o prazo dispara o fluxo sem esperar o timer', async () => {
    const clock = manualClock();
    const { screen, app } = await renderWithProviders(null, {
      session: { expiresInMs: 10_000, now: clock.now() },
      initialPath: '/posicao',
      now: clock.now,
    });
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Posição' })).toBeVisible();
    clock.advance(10_000);
    becomeVisible();
    await expectExpiredFlow(app, { reason: 'expired', redirect: '/posicao' });
  });

  it('pageshow vindo do bfcache após o prazo dispara o fluxo', async () => {
    const clock = manualClock();
    const { screen, app } = await renderWithProviders(null, {
      session: { expiresInMs: 10_000, now: clock.now() },
      initialPath: '/mercado',
      now: clock.now,
    });
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Mercado' })).toBeVisible();
    clock.advance(10_000);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    await expectExpiredFlow(app, { reason: 'expired', redirect: '/mercado' });
  });

  it('401 Unauthenticated em qualquer query dispara o fluxo com a tela atual', async () => {
    const { screen, app } = await renderWithProviders(null, {
      session: { expiresInMs: 60 * 60 * 1000 },
      initialPath: '/extrato',
      scenarios: scenarios.unauthenticated('GET /v1/balance'),
    });
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Extrato' })).toBeVisible();
    await app.queryClient
      .fetchQuery({
        queryKey: queryKeys.balance,
        queryFn: toQueryFn(() => app.context.ports.wallet.getBalance(), {
          session: app.sessionController,
        }),
      })
      .catch(() => undefined);
    await expectExpiredFlow(app, { reason: 'expired', redirect: '/extrato' });
  });

  it('mutation financeira pendente → expired-during-operation, sem reenvio e com orientação após o login', async () => {
    const clock = manualClock();
    const { screen, app } = await renderWithProviders(null, {
      session: { expiresInMs: 10_000, now: clock.now() },
      initialPath: '/deposito',
      now: clock.now,
      scenarios: scenarios.neverResponds('POST /v1/deposits'),
    });
    await expect.element(screen.getByRole('heading', { level: 1, name: 'Depósito' })).toBeVisible();

    const amount = moneyFromDecimalString('100.00');
    if (!amount.isOk) throw new Error('fixture inválida');
    const deposit = app.queryClient.getMutationCache().build(app.queryClient, {
      mutationKey: ['deposit'],
      mutationFn: toMutationFn(
        (input: { amount: typeof amount.value }) => app.context.ports.wallet.deposit(input),
        {
          session: app.sessionController,
        },
      ),
    });
    void deposit.execute({ amount: amount.value }).catch(() => undefined);
    await expect.poll(() => countRequests('POST /v1/deposits')).toBe(1);

    clock.advance(10_000);
    becomeVisible();
    await expectExpiredFlow(app, { reason: 'expired-during-operation', redirect: '/deposito' });
    await expect
      .element(screen.getByText('Sua sessão expirou durante uma operação.', { exact: false }))
      .toBeVisible();

    await userEvent.fill(screen.getByLabelText('E-mail'), CREDENTIALS.email);
    await userEvent.fill(screen.getByLabelText('Senha', { exact: true }), CREDENTIALS.password);
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await expect.poll(() => app.router.state.location.pathname).toBe('/deposito');
    expect(app.router.state.location.search).toEqual({ notice: 'verify-operation' });
    await expect
      .element(
        screen
          .getByRole('main')
          .getByRole('status')
          .filter({ hasText: 'Confira saldo e extrato antes de tentar de novo' }),
      )
      .toBeVisible();
    expect(countRequests('POST /v1/deposits')).toBe(1);
  });

  it('publicOnly: /login com sessão válida redireciona para o destino', async () => {
    const { app } = await renderWithProviders(null, {
      session: { expiresInMs: 60 * 60 * 1000 },
      initialPath: '/login',
    });
    await expect.poll(() => app.router.state.location.pathname).toBe('/');
  });

  it('publicOnly: /cadastro com sessão válida redireciona para o Dashboard', async () => {
    const { app } = await renderWithProviders(null, {
      session: { expiresInMs: 60 * 60 * 1000 },
      initialPath: '/cadastro',
    });
    await expect.poll(() => app.router.state.location.pathname).toBe('/');
  });
});
