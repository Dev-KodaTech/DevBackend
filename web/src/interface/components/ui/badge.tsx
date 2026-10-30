import { cx } from './class-names';

export type BadgeVariant = 'up' | 'down' | 'flat' | 'current' | 'stale';

const VARIANTS: Record<BadgeVariant, string> = {
  up: 'border-up text-up',
  down: 'border-down text-down',
  flat: 'border-flat text-flat',
  current: 'border-(--color-current) text-(--color-current)',
  stale: 'border-stale text-stale',
};

/** Estado semântico sempre com texto visível, nunca só cor (FR-029). */
export function Badge({ variant, children }: { variant: BadgeVariant; children: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-sm border px-1.5 text-sm font-medium',
        VARIANTS[variant],
      )}
    >
      {children}
    </span>
  );
}
