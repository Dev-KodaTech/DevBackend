import { formatDate, formatMoney, formatTime } from '../../../domain/format';
import { messageFor } from '../../errors/api-error-messages';
import { actions, blockNames, quotePanel, states } from '../../i18n/messages';
import { useCurrentQuote } from '../../queries/use-current-quote';
import { BlockError } from '../feedback/block-error';
import { LoadingState } from '../feedback/loading-state';
import { Badge, Button, VisuallyHidden } from '../ui';

export interface QuotePanelProps {
  /** Preços exibidos: compra (Venda, posição), venda (Compra) ou ambos (Dashboard, Mercado). */
  readonly mode: 'both' | 'sell' | 'buy';
}

/** "às 13:10", com a data completa para leitores de tela quando não é hoje. */
function QuotedAt({ quotedAt }: { quotedAt: Date }) {
  const isToday = formatDate(quotedAt) === formatDate(new Date());
  return (
    <span className="text-muted">
      {quotePanel.at(formatTime(quotedAt))}
      {!isToday && <VisuallyHidden> {quotePanel.onDate(formatDate(quotedAt))}</VisuallyHidden>}
    </span>
  );
}

/**
 * Cotação atual com estado `current | stale | unavailable` (data-model.md §2). `stale` mantém
 * os valores anteriores marcados como desatualizados e nunca os apresenta como atuais.
 */
export function QuotePanel({ mode }: QuotePanelProps) {
  const { state, refresh } = useCurrentQuote();

  switch (state.status) {
    case 'loading':
      return <LoadingState blockName={blockNames.quote} />;
    case 'unavailable':
      return <BlockError error={state.error} blockName={blockNames.quote} onRetry={refresh} />;
    case 'current':
    case 'stale': {
      const { buyPrice, sellPrice, quotedAt } = state.data;
      return (
        <div className="flex flex-col gap-2 text-sm">
          <dl className="flex flex-wrap gap-x-6 gap-y-1">
            {mode !== 'sell' && (
              <div className="flex gap-2">
                <dt className="text-muted">{quotePanel.buyPrice}</dt>
                <dd className="font-semibold tabular-nums">{formatMoney(buyPrice)}</dd>
              </div>
            )}
            {mode !== 'buy' && (
              <div className="flex gap-2">
                <dt className="text-muted">{quotePanel.sellPrice}</dt>
                <dd className="font-semibold tabular-nums">{formatMoney(sellPrice)}</dd>
              </div>
            )}
          </dl>
          <p className="flex flex-wrap items-center gap-2">
            <QuotedAt quotedAt={quotedAt} />
            {state.status === 'current' ? (
              <Badge variant="current">{states.current}</Badge>
            ) : (
              <Badge variant="stale">{states.staleAt(formatTime(quotedAt))}</Badge>
            )}
          </p>
          {state.status === 'stale' && <p className="text-stale">{messageFor(state.error)}</p>}
          <Button variant="secondary" className="self-start" onPress={refresh}>
            {actions.refreshNow}
          </Button>
        </div>
      );
    }
  }
}
