import type { ReactNode, Ref } from 'react';
import {
  FieldError,
  Input,
  Label,
  Text,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components';
import { cx } from './class-names';

export interface TextFieldProps extends Omit<AriaTextFieldProps, 'className' | 'children'> {
  readonly label: string;
  readonly description?: ReactNode;
  /** Mensagem de erro já em pt-BR; marca o campo como inválido. */
  readonly errorMessage?: string | undefined;
  readonly className?: string;
  /** Permite ao formulário focar o primeiro campo inválido. */
  readonly inputRef?: Ref<HTMLInputElement>;
}

export const INPUT_CLASSES = cx(
  'min-h-11 w-full rounded-md border border-border bg-background px-3 text-base text-foreground',
  'outline-none data-focused:outline-2 data-focused:outline-offset-2 data-focused:outline-focus-ring',
  'data-invalid:border-danger data-disabled:opacity-60',
);

/** Label, Input, descrição e FieldError ligados por `aria-describedby` (RAC). */
export function TextField({
  label,
  description,
  errorMessage,
  className,
  inputRef,
  ...props
}: TextFieldProps) {
  return (
    <AriaTextField
      {...props}
      isInvalid={errorMessage !== undefined || props.isInvalid === true}
      className={cx('flex flex-col gap-1', className)}
    >
      <Label className="text-sm font-medium text-foreground">{label}</Label>
      <Input ref={inputRef} className={INPUT_CLASSES} />
      {description !== undefined && (
        <Text slot="description" className="text-sm text-muted">
          {description}
        </Text>
      )}
      <FieldError className="text-sm text-danger">{errorMessage}</FieldError>
    </AriaTextField>
  );
}
