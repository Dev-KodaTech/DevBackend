import { parseDate } from '@internationalized/date';
import { useContext, useEffect, useRef, type ContextType } from 'react';
import {
  DateField as AriaDateField,
  DateFieldStateContext,
  DateInput,
  DateSegment,
  FieldError,
  Label,
} from 'react-aria-components';
import type { CivilDate } from '../../../domain/models';
import { cx } from './class-names';
import { INPUT_CLASSES } from './text-field';

export interface DateFieldProps {
  readonly label: string;
  /** Valor inicial; para limpar o campo, o pai o remonta (`key`). */
  readonly defaultValue?: CivilDate | undefined;
  /**
   * Texto do campo: `''` vazio, `YYYY-MM-DD` completo ou os segmentos digitados
   * (`30/09/aaaa`) quando incompleto — quem valida o formato é o schema do formulário.
   */
  readonly onChange: (text: string) => void;
  readonly errorMessage?: string | undefined;
  readonly name?: string;
}

type Segments = NonNullable<ContextType<typeof DateFieldStateContext>>['segments'];

const pad = (value: number | null | undefined, length: number): string =>
  String(value ?? '').padStart(length, '0');

const textOfSegments = (segments: Segments): string => {
  const editable = segments.filter((segment) => segment.isEditable);
  if (editable.every((segment) => segment.isPlaceholder)) return '';
  if (editable.some((segment) => segment.isPlaceholder)) {
    return editable
      .map((segment) => (segment.isPlaceholder ? segment.placeholder : segment.text))
      .join('/');
  }
  const valueOf = (type: string) => editable.find((segment) => segment.type === type)?.value;
  return `${pad(valueOf('year'), 4)}-${pad(valueOf('month'), 2)}-${pad(valueOf('day'), 2)}`;
};

/**
 * O `onChange` do RAC só informa datas completas; o texto vem dos segmentos para que uma data
 * pela metade chegue ao formulário como erro de formato, e não como "sem filtro".
 */
function SegmentsReporter({
  initialText,
  onChange,
}: {
  initialText: string;
  onChange: (text: string) => void;
}) {
  const state = useContext(DateFieldStateContext);
  const text = state === null ? initialText : textOfSegments(state.segments);
  const reported = useRef(initialText);
  useEffect(() => {
    if (text === reported.current) return;
    reported.current = text;
    onChange(text);
  }, [text, onChange]);
  return null;
}

/** Data dd/mm/aaaa (segmentos acessíveis do RAC, `I18nProvider` pt-BR). */
export function DateField({ label, defaultValue, onChange, errorMessage, name }: DateFieldProps) {
  return (
    <AriaDateField
      defaultValue={defaultValue === undefined ? null : parseDate(defaultValue)}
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
      <SegmentsReporter initialText={defaultValue ?? ''} onChange={onChange} />
      <FieldError className="text-sm text-danger">{errorMessage}</FieldError>
    </AriaDateField>
  );
}
