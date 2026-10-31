import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { formatDateTime, formatMoney } from '../../../domain/format';
import { OperationResult } from '../../components/blocks/operation-result';
import { VerifyOperationNotice } from '../../components/feedback/verify-operation-notice';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Alert, Button, Link } from '../../components/ui';
import { messageFor } from '../../errors/api-error-messages';
import { amountSchema } from '../../forms/amount-schema';
import { FormAmountField } from '../../forms/form-amount-field';
import { deposit, fields, notices, operationResult, screenTitles } from '../../i18n/messages';
import { useDeposit } from '../../queries/use-deposit';

const depositSchema = z.object({ amount: amountSchema });

export default function DepositScreen() {
  usePageTitle(screenTitles.deposit);
  const { state, mutate, reset } = useDeposit();

  const {
    control,
    handleSubmit,
    setError,
    reset: resetForm,
  } = useForm({
    resolver: zodResolver(depositSchema),
    defaultValues: { amount: '' },
  });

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

  return (
    <>
      <h1 className="text-2xl font-semibold">{screenTitles.deposit}</h1>
      <VerifyOperationNotice />
      <Alert tone="info">
        <p>{notices.simulatedDeposit}</p>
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
        <form
          noValidate
          className="flex max-w-md flex-col gap-4"
          onSubmit={(event) => {
            void handleSubmit(({ amount }) => {
              mutate({ amount });
            })(event);
          }}
        >
          <FormAmountField control={control} name="amount" label={fields.amount} />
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
          <Button
            type="submit"
            isDisabled={state.status === 'pending' || state.status === 'unknown'}
            className="self-start"
          >
            {deposit.confirm}
          </Button>
        </form>
      )}
    </>
  );
}
