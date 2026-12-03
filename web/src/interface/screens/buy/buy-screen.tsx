import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { formatAmountInput, parseAmountPtBr } from '../../../domain/amount-input';
import { formatBtc, formatDateTime, formatMoney } from '../../../domain/format';
import type { Quote } from '../../../domain/models';
import { isZeroMoney, money, subtractMoney, type Money } from '../../../domain/money';
import { estimateBuy } from '../../../domain/preview';
import { OperationResult } from '../../components/blocks/operation-result';
import { OperationSteps, type OperationStep } from '../../components/blocks/operation-steps';
import { PreviewDialog } from '../../components/blocks/preview-dialog';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { SummaryList } from '../../components/blocks/summary-list';
import { VerifyOperationNotice } from '../../components/feedback/verify-operation-notice';
import { PageHeader } from '../../components/layout/page-header';
import { ScreenBlock } from '../../components/layout/screen-block';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Alert } from '../../components/ui/alert';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { ChipButton } from '../../components/ui/chip-button';
import { Link } from '../../components/ui/link';
import { TILE } from '../../components/ui/class-names';
import { messageFor } from '../../errors/api-error-messages';
import { amountSchema } from '../../forms/amount-schema';
import { FormAmountField } from '../../forms/form-amount-field';
import {
  actions,
  balanceIndicator,
  buy,
  fields,
  notices,
  operation,
  operationResult,
  screenTitles,
  states,
} from '../../i18n/messages';
import type { BlockState } from '../../queries/block-state';
import { useBalance, type BalanceState } from '../../queries/use-balance';
import { useCurrentQuote } from '../../queries/use-current-quote';
import { usePurchase } from '../../queries/use-purchase';

const buySchema = z.object({ amount: amountSchema });

const QUICK_AMOUNTS: readonly Money[] = [money(10_000n), money(50_000n), money(100_000n)];

/** Saldo disponível (FR-023); com saldo zero, o atalho para depositar. */
function AvailableBalance({ state }: { state: BalanceState }) {
  return (
    <dl className={TILE}>
      <dt className="text-sm text-muted">{buy.balance}</dt>
      <dd className="text-xl font-semibold tracking-tight tabular-nums">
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

interface BuyEstimateProps {
  readonly amount: Money | null;
  readonly quote: BlockState<Quote>;
  readonly balance: BalanceState;
}

/** Estimativa ao vivo enquanto se digita; a prévia e o resultado oficial seguem iguais. */
function BuyEstimate({ amount, quote, balance }: BuyEstimateProps) {
  const sellPrice = quote.status === 'current' ? quote.data.sellPrice : null;
  const currentBalance = balance.status === 'current' ? balance.balance : null;
  const balanceAfter =
    amount === null || currentBalance === null ? null : subtractMoney(currentBalance, amount);
  const isOverBalance = balanceAfter !== null && balanceAfter.cents < 0n;
  return (
    <ScreenBlock
      title={operation.estimate}
      headerAside={<Badge variant="flat">{operation.notBinding}</Badge>}
    >
      <div className="flex flex-col gap-1 rounded-lg bg-surface p-4">
        <span className="text-sm text-muted">{buy.youGet}</span>
        <span className="text-2xl font-bold tracking-tight tabular-nums">
          {amount === null || sellPrice === null
            ? operation.pending
            : formatBtc(estimateBuy(amount, sellPrice))}
        </span>
      </div>
      <SummaryList
        rows={[
          {
            label: buy.amountLine,
            value: amount === null ? operation.pending : formatMoney(amount),
          },
          {
            label: buy.balanceAfter,
            value: balanceAfter === null ? operation.pending : formatMoney(balanceAfter),
            tone: isOverBalance ? 'text-danger' : '',
          },
        ]}
      />
      {isOverBalance && <p className="text-sm font-medium text-danger">{buy.overBalance}</p>}
      <p className="rounded-lg bg-surface p-3 text-sm text-muted">
        {notices.buyUsesConfirmationQuote}
      </p>
    </ScreenBlock>
  );
}

export default function BuyScreen() {
  usePageTitle(screenTitles.buy);
  const { state, mutate, reset } = usePurchase();
  const { state: quote, refresh: refreshQuote } = useCurrentQuote();
  const { state: balance } = useBalance();
  const [previewAmount, setPreviewAmount] = useState<Money | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    clearErrors,
    reset: resetForm,
  } = useForm({
    resolver: zodResolver(buySchema),
    defaultValues: { amount: '' },
  });
  const amountText = useWatch({ control, name: 'amount' });
  const parsedAmount = parseAmountPtBr(amountText);
  const amount = parsedAmount.isOk ? parsedAmount.value : null;

  // Valor recusado pela API fica junto ao campo, como os erros de formato.
  const isInvalidAmount = state.status === 'refused' && state.error.kind === 'InvalidAmount';
  useEffect(() => {
    if (isInvalidAmount) {
      setError('amount', { message: messageFor({ kind: 'InvalidAmount' }, 'buy') });
    }
  }, [isInvalidAmount, setError]);

  const hasCurrentQuote = quote.status === 'current';
  const isPending = state.status === 'pending';
  const isPreviewOpen = previewAmount !== null && (state.status === 'idle' || isPending);
  const step: OperationStep = state.status === 'success' ? 3 : isPreviewOpen ? 2 : 1;
  const closePreview = useCallback(() => {
    setPreviewAmount(null);
  }, []);

  const startOver = (): void => {
    reset();
    resetForm();
    setPreviewAmount(null);
  };

  const pickAmount = (value: Money): void => {
    setValue('amount', formatAmountInput(value), { shouldDirty: true });
    clearErrors('amount');
  };

  const availableBalance =
    balance.status === 'current' && !isZeroMoney(balance.balance) ? balance.balance : null;
  const isBusy = isPending || state.status === 'unknown';

  return (
    <>
      <PageHeader title={screenTitles.buy} description={buy.description}>
        <OperationSteps label={buy.stepsLabel} current={step} />
      </PageHeader>
      <VerifyOperationNotice />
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
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ScreenBlock title={buy.formTitle}>
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
              <AvailableBalance state={balance} />
              <QuotePanel mode="sell" />
            </div>
            <form
              noValidate
              className="flex flex-col gap-5"
              onSubmit={(event) => {
                void handleSubmit(({ amount: value }) => {
                  if (!hasCurrentQuote) return;
                  reset();
                  setPreviewAmount(value);
                })(event);
              }}
            >
              <FormAmountField
                control={control}
                name="amount"
                label={fields.amount}
                size="lg"
                prefix="R$"
              />
              <div
                role="group"
                aria-label={operation.quickAmounts}
                className="flex flex-wrap gap-2"
              >
                {QUICK_AMOUNTS.map((value) => (
                  <ChipButton
                    key={value.cents.toString()}
                    isDisabled={isBusy}
                    onPress={() => {
                      pickAmount(value);
                    }}
                  >
                    {formatMoney(value)}
                  </ChipButton>
                ))}
                <ChipButton
                  isDisabled={isBusy || availableBalance === null}
                  onPress={() => {
                    if (availableBalance !== null) pickAmount(availableBalance);
                  }}
                >
                  {buy.allBalance}
                </ChipButton>
              </div>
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
                size="lg"
                isDisabled={!hasCurrentQuote || isBusy}
                className="w-full"
              >
                {buy.openPreview}
              </Button>
            </form>
          </ScreenBlock>
          <BuyEstimate amount={amount} quote={quote} balance={balance} />
        </div>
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
