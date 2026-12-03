import { cx } from './class-names';

export type BadgeVariant = 'up' | 'down' | 'flat' | 'current' | 'stale';

const VARIANTS: Record<BadgeVariant, string> = {
  up: 'border-up bg-up-soft text-up',
  down: 'border-down bg-down-soft text-down',
  flat: 'border-flat text-flat',
  current: 'border-(--color-current) bg-current-soft text-(--color-current)',
  stale: 'border-stale text-stale',
};

/** Estado semântico sempre com texto visível, nunca só cor (FR-029). */
export function Badge({ variant, children }: { variant: BadgeVariant; children: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full border px-2 text-xs/5 font-semibold',
        VARIANTS[variant],
      )}
    >
      {children}
    </span>
  );
}
