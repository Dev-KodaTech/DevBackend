import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { formatBtc, formatDateTime, formatMoney } from '../../../domain/format';
import { isZeroMoney, type Money } from '../../../domain/money';
import { OperationResult } from '../../components/blocks/operation-result';
import { PreviewDialog } from '../../components/blocks/preview-dialog';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { VerifyOperationNotice } from '../../components/feedback/verify-operation-notice';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Alert, Button, Link } from '../../components/ui';
import { messageFor } from '../../errors/api-error-messages';
import { amountSchema } from '../../forms/amount-schema';
import { FormAmountField } from '../../forms/form-amount-field';
import {
  actions,
  balanceIndicator,
  buy,
  fields,
  operationResult,
  screenTitles,
  states,
} from '../../i18n/messages';
import { useBalance } from '../../queries/use-balance';
import { useCurrentQuote } from '../../queries/use-current-quote';
import { usePurchase } from '../../queries/use-purchase';

const buySchema = z.object({ amount: amountSchema });

/** Saldo disponível (FR-023); com saldo zero, o atalho para depositar. */
function AvailableBalance() {
  const { state } = useBalance();
  return (
    <dl className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <dt className="text-muted">{buy.balance}</dt>
      <dd className="font-semibold tabular-nums">
        {state.status === 'current' && formatMoney(state.balance)}
        {state.status === 'stale' &&
          `${balanceIndicator.lastKnown(formatMoney(state.balance))} ${balanceIndicator.stale}`}
        {state.status === 'loading' && states.loading}
        {state.status === 'unavailable' && balanceIndicator.unavailable}
      </dd>
      {state.status === 'current' && isZeroMoney(state.balance) && (
        <dd>
          <Link to="/deposito">{buy.makeDeposit}</Link>
        </dd>
      )}
    </dl>
  );
}

export default function BuyScreen() {
  usePageTitle(screenTitles.buy);
  const { state, mutate, reset } = usePurchase();
  const { state: quote, refresh: refreshQuote } = useCurrentQuote();
  const [previewAmount, setPreviewAmount] = useState<Money | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    reset: resetForm,
  } = useForm({
    resolver: zodResolver(buySchema),
    defaultValues: { amount: '' },
  });

  // Valor recusado pela API fica junto ao campo, como os erros de formato.
  const isInvalidAmount = state.status === 'refused' && state.error.kind === 'InvalidAmount';
  useEffect(() => {
    if (isInvalidAmount) {
      setError('amount', { message: messageFor({ kind: 'InvalidAmount' }, 'buy') });
    }
  }, [isInvalidAmount, setError]);

  const hasCurrentQuote = quote.status === 'current';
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
      <h1 className="text-2xl font-semibold">{screenTitles.buy}</h1>
      <VerifyOperationNotice />
      <AvailableBalance />
      <QuotePanel mode="sell" />
      {state.status === 'success' ? (
        <OperationResult
          title={buy.resultTitle}
          items={[
            { label: buy.amountInvested, value: formatMoney(state.result.amountInvested) },
            { label: buy.btcAmount, value: formatBtc(state.result.btcAmount) },
            { label: buy.price, value: formatMoney(state.result.price) },
            { label: buy.purchasedAt, value: formatDateTime(state.result.purchasedAt) },
            { label: buy.newBalance, value: formatMoney(state.result.balance) },
          ]}
          onNewOperation={startOver}
        />
      ) : (
        <form
          noValidate
          className="flex max-w-md flex-col gap-4"
          onSubmit={(event) => {
            void handleSubmit(({ amount }) => {
              if (!hasCurrentQuote) return;
              reset();
              setPreviewAmount(amount);
            })(event);
          }}
        >
          <FormAmountField control={control} name="amount" label={fields.amount} />
          {!hasCurrentQuote && quote.status !== 'loading' && (
            <Alert tone="error">
              <p>{buy.quoteRequired}</p>
              <Button variant="secondary" className="self-start" onPress={refreshQuote}>
                {actions.retry}
              </Button>
            </Alert>
          )}
          {state.status === 'refused' && !isInvalidAmount && (
            <Alert tone="error">
              <p>{messageFor(state.error, 'buy')}</p>
            </Alert>
          )}
          {state.status === 'unknown' && (
            <Alert tone="error">
              <p>{messageFor({ kind: 'OutcomeUnknown' }, 'buy')}</p>
              <div className="flex flex-wrap gap-4">
                <Link to="/">{operationResult.checkBalance}</Link>
                <Link to="/posicao">{operationResult.checkPositions}</Link>
                <Link to="/extrato">{operationResult.checkStatement}</Link>
              </div>
            </Alert>
          )}
          <Button
            type="submit"
            isDisabled={!hasCurrentQuote || isPending || state.status === 'unknown'}
            className="self-start"
          >
            {buy.openPreview}
          </Button>
        </form>
      )}
      {previewAmount !== null && (
        <PreviewDialog
          kind="buy"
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
