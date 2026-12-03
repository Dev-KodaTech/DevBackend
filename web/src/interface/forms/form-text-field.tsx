import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { TextField, type TextFieldProps } from '../components/ui/text-field';

export interface FormTextFieldProps<V extends FieldValues, T = V> extends Omit<
  TextFieldProps,
  'name' | 'value' | 'onChange' | 'onBlur' | 'errorMessage'
> {
  // `T`: valores já transformados pelo resolver (saída do schema Zod).
  readonly control: Control<V, unknown, T>;
  readonly name: FieldPath<V>;
}

/** TextField ligado ao React Hook Form: valor, blur, foco no erro e mensagem do campo. */
export function FormTextField<V extends FieldValues, T = V>({
  control,
  name,
  ...props
}: FormTextFieldProps<V, T>) {
  const { field, fieldState } = useController({ control, name });
  return (
    <TextField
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
