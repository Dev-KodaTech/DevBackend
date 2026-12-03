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
  /** `lg`: campo de destaque das telas de operação (valor grande, prefixo visível). */
  readonly size?: 'md' | 'lg';
  /** Texto decorativo dentro do campo, à esquerda (ex.: "R$"); o rótulo já carrega o sentido. */
  readonly prefix?: string;
}

export const INPUT_CLASSES = cx(
  'min-h-11 w-full rounded-md border border-border bg-background px-3 text-base text-foreground',
  'outline-none data-focused:outline-2 data-focused:outline-offset-2 data-focused:outline-focus-ring',
  'data-invalid:border-danger data-disabled:opacity-60',
);

const LG_INPUT_CLASSES = cx(
  'min-h-16 w-full rounded-xl border border-border bg-background px-4 text-2xl font-bold text-foreground tabular-nums',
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
  size = 'md',
  prefix,
  ...props
}: TextFieldProps) {
  const input = (
    <Input
      ref={inputRef}
      className={cx(
        size === 'lg' ? LG_INPUT_CLASSES : INPUT_CLASSES,
        prefix !== undefined && (size === 'lg' ? 'pl-14' : 'pl-10'),
      )}
    />
  );
  return (
    <AriaTextField
      {...props}
      isInvalid={errorMessage !== undefined || props.isInvalid === true}
      className={cx('flex flex-col gap-1', className)}
    >
      <Label className="text-sm font-semibold text-foreground">{label}</Label>
      {prefix === undefined ? (
        input
      ) : (
        <div className="relative">
          <span
            aria-hidden="true"
            className={cx(
              'pointer-events-none absolute inset-y-0 left-0 flex items-center font-semibold text-muted',
              size === 'lg' ? 'pl-4 text-xl' : 'pl-3',
            )}
          >
            {prefix}
          </span>
          {input}
        </div>
      )}
      {description !== undefined && (
        <Text slot="description" className="text-sm text-muted">
          {description}
        </Text>
      )}
      <FieldError className="text-sm text-danger">{errorMessage}</FieldError>
    </AriaTextField>
  );
}
