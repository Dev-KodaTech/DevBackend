import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { AmountField } from '../components/ui/amount-field';
import type { TextFieldProps } from '../components/ui/text-field';

export interface FormAmountFieldProps<V extends FieldValues, T = V> extends Omit<
  TextFieldProps,
  'name' | 'value' | 'onChange' | 'onBlur' | 'errorMessage' | 'inputMode' | 'type'
> {
  // `T`: valores já transformados pelo resolver (saída do schema Zod).
  readonly control: Control<V, unknown, T>;
  readonly name: FieldPath<V>;
}

/** AmountField ligado ao React Hook Form: valor, blur, foco no erro e mensagem do campo. */
export function FormAmountField<V extends FieldValues, T = V>({
  control,
  name,
  ...props
}: FormAmountFieldProps<V, T>) {
  const { field, fieldState } = useController({ control, name });
  return (
    <AmountField
      {...props}
      name={field.name}
      value={field.value}
      onChange={field.onChange}
      onBlur={field.onBlur}
      inputRef={field.ref}
      errorMessage={fieldState.error?.message}
    />
  );
}
