import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { isValidCivilDate } from '../../domain/models';
// Fora do barrel `ui`: o barrel está no chunk inicial e levaria o DateField do RAC junto (SC-008).
import { DateField } from '../components/ui/date-field';

export interface FormDateFieldProps<V extends FieldValues, T = V> {
  // `T`: valores já transformados pelo resolver (saída do schema Zod).
  readonly control: Control<V, unknown, T>;
  readonly name: FieldPath<V>;
  readonly label: string;
}

/** DateField ligado ao React Hook Form: o texto do campo vai ao schema, que valida o formato. */
export function FormDateField<V extends FieldValues, T = V>({
  control,
  name,
  label,
}: FormDateFieldProps<V, T>) {
  const { field, fieldState } = useController({ control, name });
  const value: unknown = field.value;
  return (
    <DateField
      label={label}
      name={field.name}
      defaultValue={typeof value === 'string' && isValidCivilDate(value) ? value : undefined}
      onChange={field.onChange}
      errorMessage={fieldState.error?.message}
    />
  );
}
