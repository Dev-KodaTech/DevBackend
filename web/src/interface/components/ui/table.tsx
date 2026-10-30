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
  return <AriaTableHeader {...props} className="border-b border-border text-left" />;
}

export function Column(props: Omit<ColumnProps, 'className'>) {
  return <AriaColumn {...props} className={cx('px-2 py-2 font-semibold', FOCUS_RING)} />;
}

export function TableBody<T extends object>(props: TableBodyProps<T>) {
  return <AriaTableBody {...props} />;
}

export function Row<T extends object>(props: Omit<RowProps<T>, 'className'>) {
  return <AriaRow {...props} className={cx('border-b border-divider', FOCUS_RING)} />;
}

export function Cell(props: Omit<CellProps, 'className'>) {
  return <AriaCell {...props} className={cx('px-2 py-2 tabular-nums', FOCUS_RING)} />;
}
