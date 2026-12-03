import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';
import { cx, FOCUS_RING } from './class-names';

export interface ChipButtonProps extends Omit<AriaButtonProps, 'className'> {
  readonly className?: string;
}

/** Botão compacto em pílula para atalhos de valor ("R$ 500", "50%"). */
export function ChipButton({ className, ...props }: ChipButtonProps) {
  return (
    <AriaButton
      {...props}
      className={cx(
        'inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-background px-4 text-sm font-semibold text-foreground tabular-nums',
        'data-hovered:bg-surface data-pressed:bg-divider',
        'data-disabled:cursor-not-allowed data-disabled:opacity-60',
        FOCUS_RING,
        className,
      )}
    />
  );
}
