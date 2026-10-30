import { cx } from './class-names';
import { VisuallyHidden } from './visually-hidden';

export interface SkeletonProps {
  /** Rótulo anunciado a leitores de tela (ex.: "Carregando saldo"). */
  readonly label: string;
  readonly className?: string;
}

export function Skeleton({ label, className }: SkeletonProps) {
  return (
    <div role="status" aria-busy="true" className={cx('flex flex-col gap-2', className)}>
      <VisuallyHidden>{label}</VisuallyHidden>
      <div aria-hidden="true" className="h-4 w-3/4 animate-pulse rounded-sm bg-divider" />
      <div aria-hidden="true" className="h-4 w-1/2 animate-pulse rounded-sm bg-divider" />
    </div>
  );
}
