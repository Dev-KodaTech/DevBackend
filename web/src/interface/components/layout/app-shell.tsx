import { useRef, type ReactNode } from 'react';
import { navigation } from '../../i18n/messages';
import { Header } from './header';

export interface AppShellProps {
  readonly balance?: ReactNode;
  readonly children: ReactNode;
}

export function AppShell({ balance, children }: AppShellProps) {
  const mainRef = useRef<HTMLElement>(null);
  return (
    <div className="min-h-dvh">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:rounded-md focus:bg-background focus:p-2"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
      >
        {navigation.skipToContent}
      </a>
      <Header balance={balance} />
      <main
        id="conteudo"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pt-6 pb-12 outline-none md:px-6 md:pt-8"
      >
        {children}
      </main>
    </div>
  );
}
