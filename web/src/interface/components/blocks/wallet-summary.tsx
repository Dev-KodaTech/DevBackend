import type { ReactNode } from 'react';
import {
  formatBasisPoints,
  formatMoney,
  formatSignedMoney,
  formatTime,
} from '../../../domain/format';
import type { Position } from '../../../domain/models';
import { summarize, type Direction } from '../../../domain/wallet-summary';
import { actions, balanceIndicator, blockNames, dashboard, states } from '../../i18n/messages';
import type { BlockState } from '../../queries/block-state';
import { useBalance, type BalanceState } from '../../queries/use-balance';
import { usePositions } from '../../queries/use-positions';
import { BlockError } from '../feedback/block-error';
import { EmptyState } from '../feedback/empty-state';
import { LoadingState } from '../feedback/loading-state';
import { Badge, Button } from '../ui';

const labels = dashboard.summary;

const DIRECTION_TEXT: Record<Direction, string> = {
  up: states.up,
  down: states.down,
  flat: states.flat,
};

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="flex flex-wrap items-center gap-2 text-lg font-semibold tabular-nums">
        {children}
      </dd>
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
    <div className="flex flex-col gap-2">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Item label={labels.totalInvested}>{formatMoney(summary.totalInvested)}</Item>
        <Item label={labels.currentGrossValue}>{formatMoney(summary.currentGrossValue)}</Item>
        <Item label={labels.result}>{formatSignedMoney(summary.result)}</Item>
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

/**
 * Resumo da carteira (FR-017, FR-018): saldo e posição vêm de queries independentes; a falha de
 * uma não esconde a outra e cada "tentar de novo" refaz só a própria consulta.
 */
export function WalletSummary() {
  const balance = useBalance();
  const positions = usePositions();
  return (
    <div className="flex flex-col gap-4">
      <BalancePart state={balance.state} onRetry={balance.refetch} />
      <InvestmentsPart state={positions.state} onRetry={positions.refresh} />
    </div>
  );
}
