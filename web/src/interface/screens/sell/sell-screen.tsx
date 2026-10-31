import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { formatBtc, formatDateTime, formatMoney, formatTime } from '../../../domain/format';
import type { Position, RedemptionResult } from '../../../domain/models';
import type { Money } from '../../../domain/money';
import { availableForRedemption } from '../../../domain/wallet-summary';
import {
  OperationResult,
  type OperationResultSection,
} from '../../components/blocks/operation-result';
import { PreviewDialog } from '../../components/blocks/preview-dialog';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { BlockError } from '../../components/feedback/block-error';
import { EmptyState } from '../../components/feedback/empty-state';
import { VerifyOperationNotice } from '../../components/feedback/verify-operation-notice';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Alert, Badge, Button, Link } from '../../components/ui';
import { messageFor } from '../../errors/api-error-messages';
import { amountSchema } from '../../forms/amount-schema';
import { FormAmountField } from '../../forms/form-amount-field';
import {
  actions,
  blockNames,
  fields,
  notices,
  operationResult,
  screenTitles,
  sell,
  states,
} from '../../i18n/messages';
import type { BlockState } from '../../queries/block-state';
import { useCurrentQuote } from '../../queries/use-current-quote';
import { usePositions } from '../../queries/use-positions';
import { useRedemption } from '../../queries/use-redemption';

const sellSchema = z.object({ amount: amountSchema });

interface AvailableAmountProps {
  readonly position: BlockState<Position>;
  /** Cotação fora de `current`: o valor fica visível, mas marcado como desatualizado (FR-034). */
  readonly isQuoteCurrent: boolean;
  readonly onRetry: () => void;
}

/** Disponível para resgate, reconsultado a cada cotação nova junto com a posição (FR-034). */
function AvailableAmount({ position, isQuoteCurrent, onRetry }: AvailableAmountProps) {
  switch (position.status) {
    case 'loading':
      return (
        <dl className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <dt className="text-muted">{sell.available}</dt>
          <dd>{states.loading}</dd>
        </dl>
      );
    case 'unavailable':
      return (
        <BlockError error={position.error} blockName={blockNames.positions} onRetry={onRetry} />
      );
    case 'current':
    case 'stale': {
      const isStale = position.status === 'stale' || !isQuoteCurrent;
      return (
        <dl className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <dt className="text-muted">{sell.available}</dt>
          <dd className="font-semibold tabular-nums">
            {formatMoney(availableForRedemption(position.data))}
          </dd>
          <dd className="text-sm text-muted">
            {sell.positionAt(formatTime(position.data.quote.quotedAt))}
          </dd>
          {isStale && (
            <dd>
              <Badge variant="stale">{sell.stale}</Badge>
            </dd>
          )}
        </dl>
      );
    }
  }
}

const reinvestmentSections = (result: RedemptionResult): OperationResultSection[] =>
  result.reinvestment === null
    ? []
    : [
        {
          title: sell.reinvestmentTitle,
          items: [
            { label: sell.reinvestmentBtc, value: formatBtc(result.reinvestment.btcAmount) },
            {
              label: sell.reinvestmentAmount,
              value: formatMoney(result.reinvestment.amountInvested),
            },
            { label: sell.reinvestmentPrice, value: formatMoney(result.reinvestment.price) },
            {
              label: sell.reinvestmentPurchasedAt,
              value: formatDateTime(result.reinvestment.purchasedAt),
            },
          ],
        },
      ];

export default function SellScreen() {
  usePageTitle(screenTitles.sell);
  const { state, mutate, reset } = useRedemption();
  const { state: quote, refresh: refreshQuote } = useCurrentQuote();
  const { state: position, refresh: refreshPositions } = usePositions();
  const [previewAmount, setPreviewAmount] = useState<Money | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    reset: resetForm,
  } = useForm({
    resolver: zodResolver(sellSchema),
    defaultValues: { amount: '' },
  });

  // Valor recusado pela API fica junto ao campo, como os erros de formato.
  const isInvalidAmount = state.status === 'refused' && state.error.kind === 'InvalidAmount';
  useEffect(() => {
    if (isInvalidAmount) {
      setError('amount', { message: messageFor({ kind: 'InvalidAmount' }, 'sell') });
    }
  }, [isInvalidAmount, setError]);

  const hasCurrentQuote = quote.status === 'current';
  const isEmpty =
    (position.status === 'current' || position.status === 'stale') &&
    position.data.investments.length === 0;
  const isPending = state.status === 'pending';
  const closePreview = useCallback(() => {
    setPreviewAmount(null);
  }, []);

  const startOver = (): void => {
    reset();
    resetForm();
    setPreviewAmount(null);
  };

  return (
    <>
      <h1 className="text-2xl font-semibold">{screenTitles.sell}</h1>
      <VerifyOperationNotice />
      <AvailableAmount
        position={position}
        isQuoteCurrent={hasCurrentQuote}
        onRetry={refreshPositions}
      />
      <QuotePanel mode="buy" />
      <Alert tone="info" className="max-w-prose">
        <p>{notices.sellExplanation}</p>
      </Alert>
      {state.status === 'success' ? (
        <OperationResult
          title={sell.resultTitle}
          items={[
            { label: sell.amountRedeemed, value: formatMoney(state.result.amountRedeemed) },
            { label: sell.btcSold, value: formatBtc(state.result.btcSold) },
            { label: sell.price, value: formatMoney(state.result.price) },
            { label: sell.occurredAt, value: formatDateTime(state.result.occurredAt) },
            { label: sell.newBalance, value: formatMoney(state.result.balance) },
          ]}
          sections={reinvestmentSections(state.result)}
          onNewOperation={startOver}
        />
      ) : (
        <form
          noValidate
          className="flex max-w-md flex-col gap-4"
          onSubmit={(event) => {
            void handleSubmit(({ amount }) => {
              if (!hasCurrentQuote || isEmpty) return;
              reset();
              setPreviewAmount(amount);
            })(event);
          }}
        >
          {isEmpty && (
            <EmptyState
              message={sell.noInvestments}
              link={{ to: '/compra', label: sell.buyInvite }}
            />
          )}
          <FormAmountField
            control={control}
            name="amount"
            label={fields.amount}
            isDisabled={isEmpty}
          />
          {!hasCurrentQuote && quote.status !== 'loading' && !isEmpty && (
            <Alert tone="error">
              <p>{sell.quoteRequired}</p>
              <Button variant="secondary" className="self-start" onPress={refreshQuote}>
                {actions.retry}
              </Button>
            </Alert>
          )}
          {state.status === 'refused' && !isInvalidAmount && (
            <Alert tone="error">
              <p>{messageFor(state.error, 'sell')}</p>
            </Alert>
          )}
          {state.status === 'unknown' && (
            <Alert tone="error">
              <p>{messageFor({ kind: 'OutcomeUnknown' }, 'sell')}</p>
              <div className="flex flex-wrap gap-4">
                <Link to="/">{operationResult.checkBalance}</Link>
                <Link to="/posicao">{operationResult.checkPositions}</Link>
                <Link to="/extrato">{operationResult.checkStatement}</Link>
              </div>
            </Alert>
          )}
          <Button
            type="submit"
            isDisabled={!hasCurrentQuote || isEmpty || isPending || state.status === 'unknown'}
            className="self-start"
          >
            {sell.openPreview}
          </Button>
        </form>
      )}
      {previewAmount !== null && (
        <PreviewDialog
          kind="sell"
          isOpen={state.status === 'idle' || isPending}
          amount={previewAmount}
          quote={quote}
          onConfirm={() => {
            mutate({ amount: previewAmount });
          }}
          onCancel={closePreview}
          isPending={isPending}
        />
      )}
    </>
  );
}
