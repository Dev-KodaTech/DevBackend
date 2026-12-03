import type { ReactNode } from 'react';
import type { StatementEntryType } from '../../../domain/models';
import { ArrowInIcon, ArrowOutIcon, BitcoinIcon, RepeatIcon } from '../ui/icons';
import { cx } from '../ui/class-names';

/** Ícone e tom por tipo de movimentação; o nome do tipo sempre fica em texto ao lado. */
const ENTRY_ICONS: Record<StatementEntryType, { icon: ReactNode; tone: string }> = {
  DEPOSIT: { icon: <ArrowInIcon />, tone: 'bg-up-soft text-up' },
  PURCHASE: { icon: <BitcoinIcon />, tone: 'bg-surface text-primary' },
  REDEMPTION: { icon: <ArrowOutIcon />, tone: 'bg-surface text-foreground' },
  REINVESTMENT: { icon: <RepeatIcon />, tone: 'bg-current-soft text-(--color-current)' },
};

export function EntryTypeIcon({
  type,
  size = 'md',
}: {
  type: StatementEntryType;
  size?: 'sm' | 'md';
}) {
  const { icon, tone } = ENTRY_ICONS[type];
  return (
    <span
      aria-hidden="true"
      className={cx(
        'flex shrink-0 items-center justify-center rounded-lg',
        size === 'sm' ? 'size-8' : 'size-10',
        tone,
      )}
    >
      {icon}
    </span>
  );
}
