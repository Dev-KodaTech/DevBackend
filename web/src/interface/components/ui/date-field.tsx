import { CalendarDate, parseDate } from '@internationalized/date';
import {
  DateField as AriaDateField,
  DateInput,
  DateSegment,
  FieldError,
  Label,
  type DateValue,
} from 'react-aria-components';
import { isValidCivilDate, type CivilDate } from '../../../domain/models';
import { cx } from './class-names';
import { INPUT_CLASSES } from './text-field';

export interface DateFieldProps {
  readonly label: string;
  readonly value: CivilDate | undefined;
  readonly onChange: (value: CivilDate | undefined) => void;
  readonly errorMessage?: string | undefined;
  readonly name?: string;
}

const toCivilDate = (value: DateValue | null): CivilDate | undefined => {
  if (value === null) return undefined;
  const text = new CalendarDate(value.year, value.month, value.day).toString();
  return isValidCivilDate(text) ? text : undefined;
};

/** Data dd/mm/aaaa (segmentos acessíveis do RAC, `I18nProvider` pt-BR) ↔ `CivilDate`. */
export function DateField({ label, value, onChange, errorMessage, name }: DateFieldProps) {
  return (
    <AriaDateField
      value={value === undefined ? null : parseDate(value)}
      onChange={(next) => {
        onChange(toCivilDate(next));
      }}
      isInvalid={errorMessage !== undefined}
      granularity="day"
      className="flex flex-col gap-1"
      {...(name === undefined ? {} : { name })}
    >
      <Label className="text-sm font-medium text-foreground">{label}</Label>
      <DateInput className={cx(INPUT_CLASSES, 'flex items-center')}>
        {(segment) => (
          <DateSegment
            segment={segment}
            className="rounded-sm px-0.5 tabular-nums outline-none data-focused:bg-focus-ring data-focused:text-on-primary data-placeholder:text-muted"
          />
        )}
      </DateInput>
      <FieldError className="text-sm text-danger">{errorMessage}</FieldError>
    </AriaDateField>
  );
}
