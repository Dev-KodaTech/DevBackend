import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';
import { cx, FOCUS_RING } from './class-names';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export interface ButtonProps extends Omit<AriaButtonProps, 'className'> {
  readonly variant?: ButtonVariant;
  /** `lg`: ação principal de um formulário de operação. */
  readonly size?: 'md' | 'lg';
  readonly className?: string;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary data-hovered:bg-primary-hover data-pressed:bg-primary-hover',
  secondary: 'border border-border bg-background text-foreground shadow-xs data-hovered:bg-surface',
  ghost: 'text-foreground underline-offset-4 data-hovered:underline',
};

const SIZES = {
  md: 'min-h-11 px-4 text-sm',
  lg: 'min-h-12 px-6 text-base',
} as const;

export function Button({ variant = 'primary', size = 'md', className, ...props }: ButtonProps) {
  return (
    <AriaButton
      {...props}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold',
        SIZES[size],
        'data-disabled:cursor-not-allowed data-disabled:opacity-60',
        FOCUS_RING,
        VARIANTS[variant],
        className,
      )}
    />
  );
}
