import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ToggleButton } from 'react-aria-components';
import { civilDateOf, lastDays } from '../../../domain/statement-period';
import type { StatementFilter as Filter } from '../../../application/ports';
import { FormDateField } from '../../forms/form-date-field';
import { statementFilterSchema } from '../../forms/statement-filter-schema';
import { actions, fields, statement as labels } from '../../i18n/messages';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';
import { SEGMENT_GROUP, SEGMENT_TOGGLE } from '../ui/class-names';

export interface StatementFilterProps {
  /** Filtro aplicado (da URL); o pai remonta o bloco quando ele muda. */
  readonly applied: Filter;
  readonly onApply: (filter: Filter) => void;
  readonly onClear: () => void;
  /** Mensagem de erro de intervalo devolvida pela API, exibida junto ao filtro (FR-041). */
  readonly errorMessage?: string | undefined;
}

const QUICK_PERIODS = [7, 30, 90] as const;

/** Sem filtro, a API consulta os últimos 90 dias: o atalho de 90 dias aparece selecionado. */
const DEFAULT_DAYS = 90;

/** Datas inicial e final opcionais; só o formato é validado aqui, o intervalo é da API. */
export function StatementFilter({ applied, onApply, onClear, errorMessage }: StatementFilterProps) {
  // Remonta os campos ao limpar: o DateField do RAC guarda os segmentos digitados.
  const [generation, setGeneration] = useState(0);
  const today = civilDateOf(new Date());
  const isSelected = (days: number): boolean => {
    if (applied.from === undefined && applied.to === undefined) return days === DEFAULT_DAYS;
    const range = lastDays(today, days);
    return applied.from === range.from && applied.to === range.to;
  };
  const { control, handleSubmit, reset } = useForm({
    resolver: zodResolver(statementFilterSchema),
    defaultValues: { from: applied.from ?? '', to: applied.to ?? '' },
  });

  return (
    <form
      role="search"
      aria-label={labels.filter}
      noValidate
      className="flex flex-wrap items-end gap-x-6 gap-y-4 rounded-xl border border-divider bg-background p-5 shadow-xs md:p-6"
      onSubmit={(event) => {
        void handleSubmit(onApply)(event);
      }}
    >
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold">{labels.periodLabel}</span>
        <div role="group" aria-label={labels.quickPeriod} className={SEGMENT_GROUP}>
          {QUICK_PERIODS.map((days) => (
            <ToggleButton
              key={days}
              className={SEGMENT_TOGGLE}
              isSelected={isSelected(days)}
              onChange={() => {
                onApply(lastDays(today, days));
              }}
            >
              {labels.lastDays(days)}
            </ToggleButton>
          ))}
        </div>
      </div>
      <div key={generation} className="flex flex-wrap gap-4">
        <FormDateField control={control} name="from" label={fields.from} />
        <FormDateField control={control} name="to" label={fields.to} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">{actions.applyFilter}</Button>
        <Button
          variant="secondary"
          onPress={() => {
            reset({ from: '', to: '' });
            setGeneration((value) => value + 1);
            onClear();
          }}
        >
          {actions.clearFilter}
        </Button>
      </div>
      {errorMessage !== undefined && (
        <Alert tone="error" className="basis-full">
          <p>{errorMessage}</p>
        </Alert>
      )}
    </form>
  );
}
