import type { ReactNode } from 'react';
import {
  formatBasisPoints,
  formatMoney,
  formatShare,
  formatSignedMoney,
  formatTime,
} from '../../../domain/format';
import type { Money } from '../../../domain/money';
import type { Position } from '../../../domain/models';
import { allocate, summarize, type Direction } from '../../../domain/wallet-summary';
import { actions, balanceIndicator, blockNames, dashboard, states } from '../../i18n/messages';
import type { BlockState } from '../../queries/block-state';
import { useBalance, type BalanceState } from '../../queries/use-balance';
import { usePositions } from '../../queries/use-positions';
import { BlockError } from '../feedback/block-error';
import { EmptyState } from '../feedback/empty-state';
import { LoadingState } from '../feedback/loading-state';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { cx } from '../ui/class-names';

const labels = dashboard.summary;

const DIRECTION_TEXT: Record<Direction, string> = {
  up: states.up,
  down: states.down,
  flat: states.flat,
};

const DIRECTION_TONE: Record<Direction, string> = {
  up: 'text-up',
  down: 'text-down',
  flat: '',
};

function Item({ label, children, tone }: { label: string; children: ReactNode; tone?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-surface p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd
        className={cx(
          'flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight tabular-nums',
          tone,
        )}
      >
        {children}
      </dd>
    </div>
  );
}

/** Patrimônio = saldo + valor bruto atual, com a fatia de cada parte numa barra decorativa. */
function PatrimonyPart({ balance, gross }: { balance: Money; gross: Money }) {
  const allocation = allocate(balance, gross);
  if (allocation === null) return null;
  const cashWidth = Number(allocation.cashShareBp);
  return (
    <div className="flex flex-col gap-3 border-b border-divider pb-5">
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted">{labels.patrimony}</p>
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-3xl font-bold tracking-tight tabular-nums md:text-4xl">
            {formatMoney(allocation.total)}
          </span>
          <span className="text-sm text-muted">{labels.patrimonyHint}</span>
        </p>
      </div>
      <div className="flex max-w-xl flex-col gap-2">
        <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-divider">
          <svg
            className="block h-full w-full"
            viewBox="0 0 10000 10"
            preserveAspectRatio="none"
            focusable="false"
          >
            <rect width={cashWidth} height="10" className="fill-chart-cash" />
            <rect x={cashWidth} width={10_000 - cashWidth} height="10" className="fill-brand-btc" />
          </svg>
        </div>
        <ul
          aria-label={labels.allocation}
          className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted tabular-nums"
        >
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-xs bg-chart-cash" />
            {labels.cashShare(formatShare(allocation.cashShareBp))}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-xs bg-brand-btc" />
            {labels.bitcoinShare(formatShare(allocation.bitcoinShareBp))}
          </li>
        </ul>
      </div>
    </div>
  );
}

function BalancePart({ state, onRetry }: { state: BalanceState; onRetry: () => void }) {
  switch (state.status) {
    case 'loading':
      return <LoadingState blockName={balanceIndicator.blockName} />;
    case 'unavailable':
      return (
        <BlockError error={state.error} blockName={balanceIndicator.blockName} onRetry={onRetry} />
      );
    case 'current':
      return (
        <dl>
          <Item label={labels.balance}>{formatMoney(state.balance)}</Item>
        </dl>
      );
    case 'stale':
      return (
        <div className="flex flex-col gap-2">
          <dl>
            <Item label={labels.balance}>
              {formatMoney(state.balance)}
              <Badge variant="stale">{balanceIndicator.stale}</Badge>
            </Item>
          </dl>
          <Button variant="secondary" className="self-start" onPress={onRetry}>
            {actions.retryBlock(balanceIndicator.blockName)}
          </Button>
        </div>
      );
  }
}

function InvestmentsPart({ state, onRetry }: { state: BlockState<Position>; onRetry: () => void }) {
  if (state.status === 'loading') return <LoadingState blockName={blockNames.positions} />;
  if (state.status === 'unavailable') {
    return <BlockError error={state.error} blockName={blockNames.positions} onRetry={onRetry} />;
  }

  const summary = summarize(state.data.investments);
  if (summary === null) {
    return (
      <EmptyState
        message={states.noInvestments}
        link={{ to: '/compra', label: labels.buyInvite }}
      />
    );
  }

  // Cotação `stale` (FR-018): os totais seguem os da última posição, marcados como desatualizados.
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Item label={labels.totalInvested}>{formatMoney(summary.totalInvested)}</Item>
        <Item label={labels.currentGrossValue}>{formatMoney(summary.currentGrossValue)}</Item>
        <Item label={labels.result} tone={DIRECTION_TONE[summary.direction]}>
          {formatSignedMoney(summary.result)}
        </Item>
        {summary.variationBp !== undefined && (
          <Item label={labels.variation}>
            {formatBasisPoints(summary.variationBp)}
            <Badge variant={summary.direction}>{DIRECTION_TEXT[summary.direction]}</Badge>
          </Item>
        )}
      </dl>
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        {labels.derivedAt(formatTime(state.data.quote.quotedAt))}
        {state.status === 'stale' && <Badge variant="stale">{states.stale}</Badge>}
      </p>
      {state.status === 'stale' && (
        <Button variant="secondary" className="self-start" onPress={onRetry}>
          {actions.retryBlock(blockNames.positions)}
        </Button>
      )}
    </div>
  );
}

/** Valor bruto atual da posição, quando há posição com investimentos para somar ao saldo. */
const grossValueOf = (state: BlockState<Position>): Money | null => {
  if (state.status !== 'current' && state.status !== 'stale') return null;
  return summarize(state.data.investments)?.currentGrossValue ?? null;
};

/**
 * Resumo da carteira (FR-017, FR-018): saldo e posição vêm de queries independentes; a falha de
 * uma não esconde a outra e cada "tentar de novo" refaz só a própria consulta. O patrimônio
 * total só aparece quando as duas partes têm valor.
 */
export function WalletSummary() {
  const balance = useBalance();
  const positions = usePositions();
  const gross = grossValueOf(positions.state);
  const hasBalance = balance.state.status === 'current' || balance.state.status === 'stale';
  return (
    <div className="flex flex-col gap-5">
      {hasBalance && gross !== null && (
        <PatrimonyPart balance={balance.state.balance} gross={gross} />
      )}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,4fr)]">
        <BalancePart state={balance.state} onRetry={balance.refetch} />
        <InvestmentsPart state={positions.state} onRetry={positions.refresh} />
      </div>
    </div>
  );
}
