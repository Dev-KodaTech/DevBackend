import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { StatementFilter as Filter } from '../../../application/ports';
import { FormDateField } from '../../forms/form-date-field';
import { statementFilterSchema } from '../../forms/statement-filter-schema';
import { actions, fields, statement as labels } from '../../i18n/messages';
import { Alert, Button } from '../ui';

export interface StatementFilterProps {
  /** Filtro aplicado (da URL); o pai remonta o bloco quando ele muda. */
  readonly applied: Filter;
  readonly onApply: (filter: Filter) => void;
  readonly onClear: () => void;
  /** Mensagem de erro de intervalo devolvida pela API, exibida junto ao filtro (FR-041). */
  readonly errorMessage?: string | undefined;
}

/** Datas inicial e final opcionais; só o formato é validado aqui, o intervalo é da API. */
export function StatementFilter({ applied, onApply, onClear, errorMessage }: StatementFilterProps) {
  // Remonta os campos ao limpar: o DateField do RAC guarda os segmentos digitados.
  const [generation, setGeneration] = useState(0);
  const { control, handleSubmit, reset } = useForm({
    resolver: zodResolver(statementFilterSchema),
    defaultValues: { from: applied.from ?? '', to: applied.to ?? '' },
  });

  return (
    <form
      role="search"
      aria-label={labels.filter}
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        void handleSubmit(onApply)(event);
      }}
    >
      <div key={generation} className="flex flex-wrap gap-4">
        <FormDateField control={control} name="from" label={fields.from} />
        <FormDateField control={control} name="to" label={fields.to} />
      </div>
      {errorMessage !== undefined && (
        <Alert tone="error">
          <p>{errorMessage}</p>
        </Alert>
      )}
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
    </form>
  );
}
