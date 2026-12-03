import { formatMoney } from '../../../domain/format';
import { actions, balanceIndicator, states } from '../../i18n/messages';
import { useBalance, type BalanceState } from '../../queries/use-balance';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { VisuallyHidden } from '../ui/visually-hidden';

function BalanceText({ state }: { state: BalanceState }) {
  switch (state.status) {
    case 'loading':
      return (
        <>
          <span
            aria-hidden="true"
            className="inline-block h-4 w-20 animate-pulse rounded-sm bg-divider"
          />
          <VisuallyHidden>{states.loadingBlock(balanceIndicator.blockName)}</VisuallyHidden>
        </>
      );
    case 'current':
      return <span className="font-semibold tabular-nums">{formatMoney(state.balance)}</span>;
    case 'stale':
      return (
        <>
          <Badge variant="stale">{balanceIndicator.stale}</Badge>{' '}
          <span className="tabular-nums">
            {balanceIndicator.lastKnown(formatMoney(state.balance))}
          </span>
        </>
      );
    case 'unavailable':
      return <span className="text-danger">{balanceIndicator.unavailable}</span>;
  }
}

/**
 * Saldo do cabeçalho (FR-013, FR-014): valor atual, "carregando", ou o último valor marcado
 * como desatualizado / aviso de indisponível, com "Tentar de novo" que refaz só o saldo.
 */
export function BalanceIndicator() {
  const { state, refetch } = useBalance();
  const hasFailed = state.status === 'stale' || state.status === 'unavailable';
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-sm">
      <p
        role="status"
        aria-live="polite"
        aria-busy={state.status === 'loading'}
        className="flex flex-wrap items-center justify-end gap-x-1 sm:flex-col sm:items-end sm:gap-0"
      >
        <span className="sr-only sm:not-sr-only sm:text-xs sm:text-muted">
          {balanceIndicator.label}
        </span>{' '}
        <span className="flex flex-wrap items-center justify-end gap-x-1">
          <BalanceText state={state} />
        </span>
      </p>
      {hasFailed && (
        <Button variant="secondary" onPress={refetch}>
          {actions.retryBlock(balanceIndicator.blockName)}
        </Button>
      )}
    </div>
  );
}
