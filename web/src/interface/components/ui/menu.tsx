import type { ReactNode } from 'react';
import {
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuTrigger,
  Popover,
  type MenuItemProps,
} from 'react-aria-components';
import { Button } from './button';
import { cx } from './class-names';

export interface MenuProps {
  /** Texto do botão que abre o menu. */
  readonly label: string;
  readonly children: ReactNode;
}

export function Menu({ label, children }: MenuProps) {
  return (
    <MenuTrigger>
      <Button variant="secondary">{label}</Button>
      <Popover className="min-w-48 rounded-md border border-border bg-background p-1 shadow-lg">
        <AriaMenu className="outline-none">{children}</AriaMenu>
      </Popover>
    </MenuTrigger>
  );
}

export function MenuItem(props: Omit<MenuItemProps, 'className'>) {
  return (
    <AriaMenuItem
      {...props}
      className={cx(
        'flex min-h-11 cursor-pointer items-center rounded-sm px-3 text-base outline-none',
        'data-focused:bg-surface data-focused:underline data-[current=page]:font-semibold',
      )}
    />
  );
}
