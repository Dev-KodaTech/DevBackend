import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { formatAmountInput, parseAmountPtBr } from '../../../domain/amount-input';
import { formatDateTime, formatMoney, formatSignedMoney } from '../../../domain/format';
import { addMoney, money, ZERO_MONEY, type Money } from '../../../domain/money';
import { OperationResult } from '../../components/blocks/operation-result';
import { SummaryList } from '../../components/blocks/summary-list';
import { VerifyOperationNotice } from '../../components/feedback/verify-operation-notice';
import { PageHeader } from '../../components/layout/page-header';
import { ScreenBlock } from '../../components/layout/screen-block';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { ChipButton } from '../../components/ui/chip-button';
import { InfoIcon, MailIcon } from '../../components/ui/icons';
import { Link } from '../../components/ui/link';
import { messageFor } from '../../errors/api-error-messages';
import { amountSchema } from '../../forms/amount-schema';
import { FormAmountField } from '../../forms/form-amount-field';
import {
  deposit,
  fields,
  notices,
  operation,
  operationResult,
  screenTitles,
} from '../../i18n/messages';
import { useBalance } from '../../queries/use-balance';
import { useDeposit } from '../../queries/use-deposit';

const depositSchema = z.object({ amount: amountSchema });

/** Atalhos que somam ao valor digitado. */
const QUICK_ADDS: readonly Money[] = [
  money(10_000n),
  money(50_000n),
  money(100_000n),
  money(500_000n),
];

/** Resumo calculado no cliente enquanto se digita; o novo saldo oficial vem da API. */
function DepositSummary({ amount }: { amount: Money | null }) {
  const { state } = useBalance();
  const balance = state.status === 'current' || state.status === 'stale' ? state.balance : null;
  return (
    <ScreenBlock title={operation.summary}>
      <SummaryList
        rows={[
          {
            label: deposit.currentBalance,
            value: balance === null ? operation.pending : formatMoney(balance),
          },
          {
            label: deposit.depositLine,
            value: amount === null ? operation.pending : formatSignedMoney(amount),
            tone: amount === null ? '' : 'text-up',
          },
          {
            label: deposit.balanceAfter,
            value:
              balance === null || amount === null
                ? operation.pending
                : formatMoney(addMoney(balance, amount)),
            emphasis: true,
          },
        ]}
      />
      <p className="flex items-center gap-2 rounded-lg bg-surface p-3 text-sm text-muted">
        <MailIcon />
        {notices.confirmationEmail}
      </p>
    </ScreenBlock>
  );
}

export default function DepositScreen() {
  usePageTitle(screenTitles.deposit);
  const { state, mutate, reset } = useDeposit();

  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    clearErrors,
    reset: resetForm,
  } = useForm({
    resolver: zodResolver(depositSchema),
    defaultValues: { amount: '' },
  });
  const amountText = useWatch({ control, name: 'amount' });
  const parsedAmount = parseAmountPtBr(amountText);
  const amount = parsedAmount.isOk ? parsedAmount.value : null;

  // Valor recusado pela API fica junto ao campo, como os erros de formato.
  const isInvalidAmount = state.status === 'refused' && state.error.kind === 'InvalidAmount';
  useEffect(() => {
    if (isInvalidAmount) {
      setError('amount', { message: messageFor({ kind: 'InvalidAmount' }, 'deposit') });
    }
  }, [isInvalidAmount, setError]);

  const startOver = (): void => {
    reset();
    resetForm();
  };

  const addToAmount = (value: Money): void => {
    const current = parseAmountPtBr(getValues('amount'));
    const base = current.isOk ? current.value : ZERO_MONEY;
    setValue('amount', formatAmountInput(addMoney(base, value)), { shouldDirty: true });
    clearErrors('amount');
  };

  const isBusy = state.status === 'pending' || state.status === 'unknown';

  return (
    <>
      <PageHeader title={screenTitles.deposit} description={deposit.description} />
      <VerifyOperationNotice />
      <Alert tone="info">
        <p className="flex items-center gap-2">
          <InfoIcon />
          {notices.simulatedDeposit}
        </p>
      </Alert>
      {state.status === 'success' ? (
        <OperationResult
          title={deposit.resultTitle}
          items={[
            { label: deposit.amount, value: formatMoney(state.result.amount) },
            { label: deposit.newBalance, value: formatMoney(state.result.balance) },
            { label: deposit.occurredAt, value: formatDateTime(state.result.occurredAt) },
          ]}
          onNewOperation={startOver}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ScreenBlock title={deposit.formTitle}>
            <form
              noValidate
              className="flex flex-col gap-5"
              onSubmit={(event) => {
                void handleSubmit(({ amount: value }) => {
                  mutate({ amount: value });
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
                {QUICK_ADDS.map((value) => (
                  <ChipButton
                    key={value.cents.toString()}
                    isDisabled={isBusy}
                    onPress={() => {
                      addToAmount(value);
                    }}
                  >
                    {deposit.addAmount(formatMoney(value))}
                  </ChipButton>
                ))}
              </div>
              {state.status === 'refused' && !isInvalidAmount && (
                <Alert tone="error">
                  <p>{messageFor(state.error, 'deposit')}</p>
                </Alert>
              )}
              {state.status === 'unknown' && (
                <Alert tone="error">
                  <p>{messageFor({ kind: 'OutcomeUnknown' })}</p>
                  <div className="flex flex-wrap gap-4">
                    <Link to="/">{operationResult.checkBalance}</Link>
                    <Link to="/extrato">{operationResult.checkStatement}</Link>
                  </div>
                </Alert>
              )}
              <Button type="submit" size="lg" isDisabled={isBusy} className="w-full">
                {deposit.confirm}
              </Button>
            </form>
          </ScreenBlock>
          <DepositSummary amount={amount} />
        </div>
      )}
    </>
  );
}
