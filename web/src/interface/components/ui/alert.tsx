import type { ReactNode } from 'react';
import { cx } from './class-names';

export interface AlertProps {
  /** `error` usa `role="alert"`; `info` usa `role="status"`. */
  readonly tone: 'error' | 'info';
  readonly children: ReactNode;
  readonly className?: string;
}

export function Alert({ tone, children, className }: AlertProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx(
        'flex flex-col gap-2 rounded-md border p-3 text-sm',
        tone === 'error'
          ? 'border-danger text-danger'
          : 'border-(--color-current) text-(--color-current)',
        className,
      )}
    >
      {children}
    </div>
  );
}
