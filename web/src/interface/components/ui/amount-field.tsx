import { formatAmountInput, parseAmountPtBr } from '../../../domain/amount-input';
import { TextField, type TextFieldProps } from './text-field';

export interface AmountFieldProps extends Omit<TextFieldProps, 'inputMode' | 'type'> {
  readonly value: string;
  readonly onChange: (value: string) => void;
}

/**
 * Valor em reais como texto pt-BR (nunca NumberField, que usa float). Ao perder o foco com
 * valor válido, reformata para `1.234,56`.
 */
export function AmountField({ value, onChange, onBlur, ...props }: AmountFieldProps) {
  return (
    <TextField
      {...props}
      value={value}
      onChange={onChange}
      inputMode="decimal"
      autoComplete="off"
      onBlur={(event) => {
        const parsed = parseAmountPtBr(value);
        if (parsed.isOk) onChange(formatAmountInput(parsed.value));
        onBlur?.(event);
      }}
    />
  );
}
