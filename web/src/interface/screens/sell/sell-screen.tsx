import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { formatAmountInput, parseAmountPtBr } from '../../../domain/amount-input';
import {
  formatBtc,
  formatDateTime,
  formatMoney,
  formatShare,
  formatTime,
} from '../../../domain/format';
import type { Position, Quote, RedemptionResult } from '../../../domain/models';
import { addMoney, subtractMoney, type Money } from '../../../domain/money';
import { percentOf, shareOf } from '../../../domain/operation-estimates';
import { estimateSell } from '../../../domain/preview';
import { availableForRedemption } from '../../../domain/wallet-summary';
import {
  OperationResult,
  type OperationResultSection,
} from '../../components/blocks/operation-result';
import { OperationSteps, type OperationStep } from '../../components/blocks/operation-steps';
import { PreviewDialog } from '../../components/blocks/preview-dialog';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { SummaryList } from '../../components/blocks/summary-list';
import { BlockError } from '../../components/feedback/block-error';
import { EmptyState } from '../../components/feedback/empty-state';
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
  blockNames,
  fields,
  notices,
  operation,
  operationResult,
  screenTitles,
  sell,
  states,
} from '../../i18n/messages';
import type { BlockState } from '../../queries/block-state';
import { useBalance, type BalanceState } from '../../queries/use-balance';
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
        <dl className={TILE}>
          <dt className="text-sm text-muted">{sell.available}</dt>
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
        <dl className={TILE}>
          <dt className="text-sm text-muted">{sell.available}</dt>
          <dd className="text-xl font-semibold tracking-tight tabular-nums">
            {formatMoney(availableForRedemption(position.data))}
          </dd>
          <dd className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {sell.positionAt(formatTime(position.data.quote.quotedAt))}
            {isStale && <Badge variant="stale">{sell.stale}</Badge>}
          </dd>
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

const PERCENT_SHORTCUTS = [25n, 50n, 75n] as const;

/** Quanto do disponível o valor digitado representa, numa barra decorativa com o texto ao lado. */
function PositionShare({ amount, available }: { amount: Money; available: Money }) {
  const share = shareOf(amount, available);
  if (share === null) return null;
  if (share > 10_000n) {
    return <p className="text-sm font-medium text-danger">{sell.overAvailable}</p>;
  }
  const width = Number(share);
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-divider">
        <svg
          className="block h-full w-full"
          viewBox="0 0 10000 10"
          preserveAspectRatio="none"
          focusable="false"
        >
          <rect width={width} height="10" className="fill-primary" />
        </svg>
      </div>
      <p className="text-sm text-muted tabular-nums">{sell.shareOfPosition(formatShare(share))}</p>
    </div>
  );
}

interface SellEstimateProps {
  readonly amount: Money | null;
  readonly available: Money | null;
  readonly quote: BlockState<Quote>;
  readonly balance: BalanceState;
}

/** Estimativa ao vivo enquanto se digita; a prévia e o resultado oficial seguem iguais. */
function SellEstimate({ amount, available, quote, balance }: SellEstimateProps) {
  const buyPrice = quote.status === 'current' ? quote.data.buyPrice : null;
  const currentBalance = balance.status === 'current' ? balance.balance : null;
  const remaining = amount === null || available === null ? null : subtractMoney(available, amount);
  const isOver = remaining !== null && remaining.cents < 0n;
  return (
    <ScreenBlock
      title={operation.estimate}
      headerAside={<Badge variant="flat">{operation.notBinding}</Badge>}
    >
      <div className="flex flex-col gap-1 rounded-lg bg-surface p-4">
        <span className="text-sm text-muted">{sell.estimatedBtc}</span>
        <span className="text-2xl font-bold tracking-tight tabular-nums">
          {amount === null || buyPrice === null
            ? operation.pending
            : formatBtc(estimateSell(amount, buyPrice))}
        </span>
      </div>
      <SummaryList
        rows={[
          {
            label: sell.amountLine,
            value: amount === null ? operation.pending : formatMoney(amount),
          },
          {
            label: sell.balanceAfter,
            value:
              amount === null || currentBalance === null || isOver
                ? operation.pending
                : formatMoney(addMoney(currentBalance, amount)),
            tone: amount === null || isOver ? '' : 'text-up',
          },
          {
            label: sell.remaining,
            value: remaining === null || isOver ? operation.pending : formatMoney(remaining),
          },
        ]}
      />
      <p className="rounded-lg bg-surface p-3 text-sm text-muted">
        {notices.sellUsesConfirmationQuote}
      </p>
    </ScreenBlock>
  );
}

/** A regra de liquidação (`notices.sellExplanation`) em três passos. */
function HowItWorks() {
  return (
    <ScreenBlock title={sell.howItWorks}>
      <div role="status">
        <ol className="flex flex-col gap-3 text-sm">
          {sell.howItWorksSteps.map((step, index) => (
            <li key={step} className="flex gap-3">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface text-xs font-bold"
              >
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </ScreenBlock>
  );
}

export default function SellScreen() {
  usePageTitle(screenTitles.sell);
  const { state, mutate, reset } = useRedemption();
  const { state: quote, refresh: refreshQuote } = useCurrentQuote();
  const { state: position, refresh: refreshPositions } = usePositions();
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
    resolver: zodResolver(sellSchema),
    defaultValues: { amount: '' },
  });
  const amountText = useWatch({ control, name: 'amount' });
  const parsedAmount = parseAmountPtBr(amountText);
  const amount = parsedAmount.isOk ? parsedAmount.value : null;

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
  const isPreviewOpen = previewAmount !== null && (state.status === 'idle' || isPending);
  const step: OperationStep = state.status === 'success' ? 3 : isPreviewOpen ? 2 : 1;
  const available =
    (position.status === 'current' || position.status === 'stale') && !isEmpty
      ? availableForRedemption(position.data)
      : null;
  const isBusy = isPending || state.status === 'unknown';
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

  return (
    <>
      <PageHeader title={screenTitles.sell} description={sell.description}>
        <OperationSteps label={sell.stepsLabel} current={step} />
      </PageHeader>
      <VerifyOperationNotice />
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
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ScreenBlock title={sell.formTitle}>
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
              <AvailableAmount
                position={position}
                isQuoteCurrent={hasCurrentQuote}
                onRetry={refreshPositions}
              />
              <QuotePanel mode="buy" />
            </div>
            <form
              noValidate
              className="flex flex-col gap-5"
              onSubmit={(event) => {
                void handleSubmit(({ amount: value }) => {
                  if (!hasCurrentQuote || isEmpty) return;
                  reset();
                  setPreviewAmount(value);
                })(event);
              }}
            >
              {isEmpty && (
                <EmptyState
                  message={sell.noInvestments}
                  link={{ to: '/compra', label: sell.buyInvite }}
                />
              )}
              <div className="flex flex-col gap-3">
                <FormAmountField
                  control={control}
                  name="amount"
                  label={fields.amount}
                  isDisabled={isEmpty}
                  size="lg"
                  prefix="R$"
                />
                {amount !== null && available !== null && (
                  <PositionShare amount={amount} available={available} />
                )}
              </div>
              <div role="group" aria-label={sell.partLabel} className="flex flex-wrap gap-2">
                {PERCENT_SHORTCUTS.map((percent) => (
                  <ChipButton
                    key={percent.toString()}
                    isDisabled={isBusy || available === null}
                    onPress={() => {
                      if (available !== null) pickAmount(percentOf(available, percent));
                    }}
                  >
                    {sell.percent(percent.toString())}
                  </ChipButton>
                ))}
                <ChipButton
                  isDisabled={isBusy || available === null}
                  onPress={() => {
                    if (available !== null) pickAmount(available);
                  }}
                >
                  {sell.all}
                </ChipButton>
              </div>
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
                size="lg"
                isDisabled={!hasCurrentQuote || isEmpty || isBusy}
                className="w-full"
              >
                {sell.openPreview}
              </Button>
            </form>
          </ScreenBlock>
          <div className="flex min-w-0 flex-col gap-6">
            <SellEstimate amount={amount} available={available} quote={quote} balance={balance} />
            <HowItWorks />
          </div>
        </div>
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
