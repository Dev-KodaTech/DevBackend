import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { formatMoney } from '../../../src/domain/format';
import type { DepositResult } from '../../../src/domain/models';
import { money } from '../../../src/domain/money';
import { queryKeys } from '../../../src/interface/queries/query-keys';
import { useBalance } from '../../../src/interface/queries/use-balance';
import { useDeposit } from '../../../src/interface/queries/use-deposit';
import type { FinancialMutationState } from '../../../src/interface/queries/use-financial-mutation';
import { FINANCIAL_MUTATION_KEYS } from '../../../src/interface/session/session-controller';
import { statementEmpty } from '../../msw/fixtures';
import { countRequests, scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';
import { textOf } from '../support/text';

// FR-051 a FR-053: trava anti-duplo-envio, saldo da resposta, recusa e resultado desconhecido.

const SESSION = { expiresInMs: 60 * 60 * 1000 };
const AMOUNT = { amount: money(123456n) };

const describeState = (state: FinancialMutationState<DepositResult>): string => {
  switch (state.status) {
    case 'idle':
    case 'pending':
    case 'unknown':
      return state.status;
    case 'success':
      return `success saldo=${formatMoney(state.result.balance)}`;
    case 'refused':
      return `refused erro=${state.error.kind}`;
  }
};

function DepositProbe() {
  const { state, mutate } = useDeposit();
  const balance = useBalance().state;
  return (
    <div>
      <p data-testid="state">{describeState(state)}</p>
      <p data-testid="balance">
        {balance.status === 'current' ? formatMoney(balance.balance) : balance.status}
      </p>
      <button
        type="button"
        onClick={() => {
          mutate(AMOUNT);
          mutate(AMOUNT);
        }}
      >
        Depositar duas vezes
      </button>
    </div>
  );
}

/** Permite desmontar o probe (como ao navegar para outra tela) com a mutation pendente. */
function Navigable() {
  const [isMounted, setIsMounted] = useState(true);
  return (
    <>
      {isMounted && <DepositProbe />}
      <button
        type="button"
        onClick={() => {
          setIsMounted(false);
        }}
      >
        Mudar de tela
      </button>
    </>
  );
}

const renderProbe = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(<Navigable />, { session: SESSION, ...options });

type Screen = Awaited<ReturnType<typeof renderProbe>>['screen'];

const stateText = (screen: Screen) => textOf(screen.getByTestId('state'));
const balanceText = (screen: Screen) => textOf(screen.getByTestId('balance'));
const depositTwice = (screen: Screen) =>
  userEvent.click(screen.getByRole('button', { name: 'Depositar duas vezes' }));

describe('useFinancialMutation (via useDeposit)', () => {
  it('dois mutate() em sequência síncrona geram uma única requisição', async () => {
    const { screen } = await renderProbe({ scenarios: scenarios.delay(300) });
    await depositTwice(screen);
    await expect.poll(stateText(screen)).toBe('pending');
    await expect.poll(stateText(screen)).toBe('success saldo=R$ 1.284,56');
    expect(countRequests('POST /v1/deposits')).toBe(1);
  });

  it('sucesso grava o saldo da resposta sem GET /v1/balance e invalida o extrato', async () => {
    const { screen, app } = await renderProbe();
    await expect.poll(balanceText(screen)).toBe('R$ 180,00');
    app.queryClient.setQueryData(queryKeys.statement({}), statementEmpty);
    const balanceCalls = countRequests('GET /v1/balance');

    await depositTwice(screen);

    await expect.poll(balanceText(screen)).toBe('R$ 1.284,56');
    expect(countRequests('GET /v1/balance')).toBe(balanceCalls);
    expect(app.queryClient.getQueryState(queryKeys.statement({}))?.isInvalidated).toBe(true);
  });

  it('mutationKey é uma das chaves financeiras', async () => {
    const { screen, app } = await renderProbe();
    await depositTwice(screen);
    await expect.poll(stateText(screen)).toContain('success');
    const [mutation] = app.queryClient.getMutationCache().getAll();
    expect(FINANCIAL_MUTATION_KEYS).toContain(mutation?.options.mutationKey?.[0]);
  });

  it('erro 4xx → refused com o erro e saldo inalterado', async () => {
    const { screen, app } = await renderProbe({ scenarios: scenarios.invalidAmount() });
    await expect.poll(balanceText(screen)).toBe('R$ 180,00');
    await depositTwice(screen);
    await expect.poll(stateText(screen)).toBe('refused erro=InvalidAmount');
    expect(app.queryClient.getQueryData(queryKeys.balance)).toEqual({ balance: money(18000n) });
    expect(countRequests('POST /v1/deposits')).toBe(1);
  });

  it(
    'sem resposta → unknown após 15 s e nenhuma nova requisição',
    { timeout: 30_000 },
    async () => {
      const { screen } = await renderProbe({
        scenarios: scenarios.neverResponds('POST /v1/deposits'),
      });
      await depositTwice(screen);
      await expect.poll(stateText(screen)).toBe('pending');
      await expect.poll(stateText(screen), { timeout: 20_000 }).toBe('unknown');
      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(countRequests('POST /v1/deposits')).toBe(1);
    },
  );

  it('resposta que chega depois de mudar de tela ainda atualiza saldo e invalida o extrato', async () => {
    const { screen, app } = await renderProbe({ scenarios: scenarios.delay(500) });
    await expect.poll(balanceText(screen)).toBe('R$ 180,00');
    app.queryClient.setQueryData(queryKeys.statement({}), statementEmpty);

    await depositTwice(screen);
    await expect.poll(stateText(screen)).toBe('pending');
    await userEvent.click(screen.getByRole('button', { name: 'Mudar de tela' }));
    await expect.element(screen.getByTestId('state')).not.toBeInTheDocument();

    await expect
      .poll(() => app.queryClient.getQueryData(queryKeys.balance))
      .toEqual({ balance: money(128456n) });
    expect(app.queryClient.getQueryState(queryKeys.statement({}))?.isInvalidated).toBe(true);
    expect(countRequests('POST /v1/deposits')).toBe(1);
  });
});
