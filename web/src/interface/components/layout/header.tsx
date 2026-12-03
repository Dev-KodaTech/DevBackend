import type { ReactNode } from 'react';
import { useSessionController } from '../../app-context';
import { actions, APP_NAME } from '../../i18n/messages';
import { Button } from '../ui/button';
import { LogoutIcon } from '../ui/icons';
import { MainNav } from './main-nav';

export interface HeaderProps {
  /** Indicador de saldo; fica fora do menu compacto, ao lado de "Sair" (FR-012). */
  readonly balance?: ReactNode;
}

export function Header({ balance }: HeaderProps) {
  const sessionController = useSessionController();
  return (
    <header className="sticky top-0 z-10 border-b border-divider bg-background">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 md:px-6">
        <span className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <span
            aria-hidden="true"
            className="flex size-8 items-center justify-center rounded-lg bg-primary text-base text-on-primary"
          >
            ₿
          </span>
          {APP_NAME}
        </span>
        <MainNav />
        <div className="ml-auto flex items-center gap-3">
          <div data-slot="balance">{balance}</div>
          <Button
            variant="secondary"
            onPress={() => {
              sessionController.logout();
            }}
          >
            <LogoutIcon />
            {actions.logout}
          </Button>
        </div>
      </div>
    </header>
  );
}
