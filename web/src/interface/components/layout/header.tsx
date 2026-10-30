import type { ReactNode } from 'react';
import { useSessionController } from '../../app-context';
import { actions, APP_NAME } from '../../i18n/messages';
import { Button } from '../ui';
import { MainNav } from './main-nav';

export interface HeaderProps {
  /** Indicador de saldo; fica fora do menu compacto, ao lado de "Sair" (FR-012). */
  readonly balance?: ReactNode;
}

export function Header({ balance }: HeaderProps) {
  const sessionController = useSessionController();
  return (
    <header className="sticky top-0 z-10 border-b border-divider bg-background">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <span className="text-lg font-semibold">{APP_NAME}</span>
        <MainNav />
        <div className="ml-auto flex items-center gap-3">
          <div data-slot="balance">{balance}</div>
          <Button
            variant="secondary"
            onPress={() => {
              sessionController.logout();
            }}
          >
            {actions.logout}
          </Button>
        </div>
      </div>
    </header>
  );
}
