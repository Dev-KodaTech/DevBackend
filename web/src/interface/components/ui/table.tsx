import type { ReactNode } from 'react';
import {
  Cell as AriaCell,
  Column as AriaColumn,
  Row as AriaRow,
  Table as AriaTable,
  TableBody as AriaTableBody,
  TableHeader as AriaTableHeader,
  type CellProps,
  type ColumnProps,
  type RowProps,
  type TableBodyProps,
  type TableHeaderProps,
} from 'react-aria-components';
import { cx, FOCUS_RING } from './class-names';

export interface TableProps {
  /** Legenda acessível (vira o nome da tabela). */
  readonly caption: string;
  readonly children: ReactNode;
  readonly className?: string;
}

export function Table({ caption, children, className }: TableProps) {
  return (
    <AriaTable aria-label={caption} className={cx('w-full border-collapse text-sm', className)}>
      {children}
    </AriaTable>
  );
}

export function TableHeader<T extends object>(props: TableHeaderProps<T>) {
  return <AriaTableHeader {...props} className="text-left" />;
}

// Abaixo de `sm` o texto quebra e o respiro é menor: em 360 px a tabela de cotações (única visível
// no mobile) precisa caber sem rolagem horizontal (SC-006).

/** `end`: colunas numéricas, alinhadas à direita. */
type Align = 'start' | 'end';

export function Column({
  align = 'start',
  ...props
}: Omit<ColumnProps, 'className'> & { align?: Align }) {
  return (
    <AriaColumn
      {...props}
      className={cx(
        'bg-surface px-2 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase first:rounded-l-lg last:rounded-r-lg sm:px-3 sm:whitespace-nowrap',
        align === 'end' && 'text-right',
        FOCUS_RING,
      )}
    />
  );
}

export function TableBody<T extends object>(props: TableBodyProps<T>) {
  return <AriaTableBody {...props} />;
}

export function Row<T extends object>(props: Omit<RowProps<T>, 'className'>) {
  return (
    <AriaRow
      {...props}
      className={cx('border-b border-divider last:border-b-0 hover:bg-surface', FOCUS_RING)}
    />
  );
}

export function Cell({
  align = 'start',
  ...props
}: Omit<CellProps, 'className'> & { align?: Align }) {
  return (
    <AriaCell
      {...props}
      className={cx(
        'px-2 py-3 tabular-nums sm:px-3 sm:whitespace-nowrap',
        align === 'end' && 'text-right',
        FOCUS_RING,
      )}
    />
  );
}
