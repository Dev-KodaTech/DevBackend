import { useEffect, useMemo, useRef, useState } from 'react';
import { formatBtc, formatMoney, formatTime } from '../../../domain/format';
import type { Quote } from '../../../domain/models';
import type { Money } from '../../../domain/money';
import { buildBuyPreview, buildSellPreview } from '../../../domain/preview';
import { actions, notices, preview as texts } from '../../i18n/messages';
import type { BlockState } from '../../queries/block-state';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';

export type PreviewKind = 'buy' | 'sell';

export interface PreviewDialogProps {
  readonly kind: PreviewKind;
  readonly isOpen: boolean;
  readonly amount: Money;
  /** Estado de `useCurrentQuote`; a prévia só existe com a cotação `current` (FR-050). */
  readonly quote: BlockState<Quote>;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly isPending: boolean;
}

interface PreviewContentProps {
  readonly kind: PreviewKind;
  readonly amount: Money;
  readonly quote: Quote;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly isPending: boolean;
}

// Montado a cada abertura do diálogo: a trava do "Confirmar" recomeça com a nova prévia.
function PreviewContent({
  kind,
  amount,
  quote,
  onConfirm,
  onCancel,
  isPending,
}: PreviewContentProps) {
  // Recalculada a cada cotação nova enquanto o diálogo está aberto (FR-048).
  const operationPreview = useMemo(
    () => (kind === 'buy' ? buildBuyPreview(amount, quote) : buildSellPreview(amount, quote)),
    [kind, amount, quote],
  );
  // `isPending` só chega no próximo render; a ref barra o segundo clique antes dele (FR-051).
  const confirmed = useRef(false);
  const [isConfirmed, setIsConfirmed] = useState(false);

  const confirm = (): void => {
    if (confirmed.current) return;
    confirmed.current = true;
    setIsConfirmed(true);
    onConfirm();
  };

  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-muted">{texts.amount[kind]}</dt>
        <dd className="font-medium tabular-nums">{formatMoney(operationPreview.amount)}</dd>
        <dt className="text-muted">{texts.quotePrice[kind]}</dt>
        <dd className="font-medium tabular-nums">
          {texts.priceAt(
            formatMoney(operationPreview.quotePrice),
            formatTime(operationPreview.quotedAt),
          )}
        </dd>
        <dt className="text-muted">{texts.estimatedBtc[kind]}</dt>
        <dd className="font-medium tabular-nums">
          {formatBtc(operationPreview.estimatedBtc)}{' '}
          <span className="text-sm font-normal text-muted">({notices.estimateNotBinding})</span>
        </dd>
      </dl>
      <p className="text-sm">{texts.notice[kind]}</p>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onPress={onCancel} isDisabled={isPending}>
          {actions.cancel}
        </Button>
        <Button onPress={confirm} isDisabled={isPending || isConfirmed}>
          {actions.confirm}
        </Button>
      </div>
    </>
  );
}

/**
 * Prévia de compra ou venda em diálogo modal (FR-025, FR-036). Fecha sozinha quando a cotação
 * deixa de ser `current`, exceto com a operação já enviada (FR-050).
 */
export function PreviewDialog({
  kind,
  isOpen,
  amount,
  quote,
  onConfirm,
  onCancel,
  isPending,
}: PreviewDialogProps) {
  const hasCurrentQuote = quote.status === 'current';
  useEffect(() => {
    if (isOpen && !hasCurrentQuote && !isPending) onCancel();
  }, [isOpen, hasCurrentQuote, isPending, onCancel]);

  return (
    <Dialog
      title={texts.title[kind]}
      isOpen={isOpen && (hasCurrentQuote || isPending)}
      onOpenChange={(open) => {
        if (!open && !isPending) onCancel();
      }}
    >
      {quote.status === 'current' || quote.status === 'stale' ? (
        <PreviewContent
          kind={kind}
          amount={amount}
          quote={quote.data}
          onConfirm={onConfirm}
          onCancel={onCancel}
          isPending={isPending}
        />
      ) : null}
    </Dialog>
  );
}
