import { formatDate, formatMoney, formatShare, formatTime } from '../../../domain/format';
import type { Money } from '../../../domain/money';
import { spreadOf } from '../../../domain/spread';
import { messageFor } from '../../errors/api-error-messages';
import { actions, blockNames, quotePanel, states } from '../../i18n/messages';
import { useCurrentQuote } from '../../queries/use-current-quote';
import { BlockError } from '../feedback/block-error';
import { LoadingState } from '../feedback/loading-state';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { cx } from '../ui/class-names';
import { RefreshIcon } from '../ui/icons';
import { VisuallyHidden } from '../ui/visually-hidden';

export interface QuotePanelProps {
  /** Preços exibidos: compra (Venda, posição), venda (Compra) ou ambos (Dashboard, Mercado). */
  readonly mode: 'both' | 'sell' | 'buy';
  /** Em linha (preço, horário e botão lado a lado), para blocos largos e baixos. */
  readonly inline?: boolean;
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

/** Venda − compra, a diferença que faz o valor atual começar abaixo do investido. */
function SpreadLine({ buyPrice, sellPrice }: { buyPrice: Money; sellPrice: Money }) {
  const spread = spreadOf(buyPrice, sellPrice);
  return (
    <p className="flex flex-wrap gap-x-2 text-muted">
      {quotePanel.spread}
      <span className="font-semibold text-foreground tabular-nums">
        {quotePanel.spreadValue(
          formatMoney(spread.amount),
          spread.bp === null ? null : formatShare(spread.bp),
        )}
      </span>
    </p>
  );
}

/**
 * Cotação atual com estado `current | stale | unavailable` (data-model.md §2). `stale` mantém
 * os valores anteriores marcados como desatualizados e nunca os apresenta como atuais.
 */
export function QuotePanel({ mode, inline = false }: QuotePanelProps) {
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
        <div
          className={cx(
            'flex gap-3 text-sm',
            inline ? 'flex-wrap items-center gap-x-6' : 'flex-col',
          )}
        >
          <dl
            className={cx('grid grid-cols-1 gap-3', mode === 'both' && 'min-[420px]:grid-cols-2')}
          >
            {mode !== 'sell' && (
              <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-surface p-4">
                <dt className="text-muted">{quotePanel.buyPrice}</dt>
                <dd className="text-lg font-semibold tracking-tight tabular-nums">
                  {formatMoney(buyPrice)}
                </dd>
              </div>
            )}
            {mode !== 'buy' && (
              <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-surface p-4">
                <dt className="text-muted">{quotePanel.sellPrice}</dt>
                <dd className="text-lg font-semibold tracking-tight tabular-nums">
                  {formatMoney(sellPrice)}
                </dd>
              </div>
            )}
          </dl>
          {mode === 'both' && <SpreadLine buyPrice={buyPrice} sellPrice={sellPrice} />}
          <p className="flex flex-wrap items-center gap-2">
            <QuotedAt quotedAt={quotedAt} />
            {state.status === 'current' ? (
              <Badge variant="current">{states.current}</Badge>
            ) : (
              <Badge variant="stale">{states.staleAt(formatTime(quotedAt))}</Badge>
            )}
          </p>
          {state.status === 'stale' && <p className="text-stale">{messageFor(state.error)}</p>}
          <Button
            variant="secondary"
            className={inline ? 'sm:ml-auto' : 'self-start'}
            onPress={refresh}
          >
            <RefreshIcon />
            {actions.refreshNow}
          </Button>
        </div>
      );
    }
  }
}
