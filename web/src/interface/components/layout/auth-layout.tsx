import type { ReactNode } from 'react';
import { APP_NAME, auth } from '../../i18n/messages';
import { CheckIcon } from '../ui/icons';

function Logo({ tone }: { tone: 'light' | 'dark' }) {
  return (
    <span
      className={
        tone === 'light'
          ? 'flex items-center gap-2.5 text-xl font-bold tracking-tight text-background'
          : 'flex items-center gap-2.5 text-xl font-bold tracking-tight'
      }
    >
      <span
        aria-hidden="true"
        className="flex size-9 items-center justify-center rounded-lg bg-primary text-lg text-on-primary"
      >
        ₿
      </span>
      {APP_NAME}
    </span>
  );
}

/** Painel da marca, só a partir de telas largas; decorativo para quem já leu o formulário. */
function BrandPanel() {
  return (
    <aside className="hidden flex-col justify-between gap-12 bg-foreground p-12 text-background lg:flex">
      <Logo tone="light" />
      <div className="flex max-w-md flex-col gap-8">
        <div className="flex flex-col gap-3">
          <p className="text-4xl leading-tight font-bold tracking-tight">{auth.tagline}</p>
          <p className="text-lg text-divider">{auth.intro}</p>
        </div>
        <ul aria-label={auth.featuresLabel} className="flex flex-col gap-4">
          {auth.features.map((feature) => (
            <li key={feature} className="flex items-start gap-3 text-divider">
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-btc text-foreground"
              >
                <CheckIcon className="size-3.5" />
              </span>
              {feature}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-divider">{auth.footnote}</p>
    </aside>
  );
}

export interface AuthLayoutProps {
  readonly title: string;
  readonly description: string;
  /** Avisos (ex.: motivo do redirecionamento) exibidos acima do formulário. */
  readonly notice?: ReactNode;
  /** O formulário, dentro do cartão. */
  readonly children: ReactNode;
  /** Linha abaixo do cartão (ex.: "Ainda não tem conta? Criar conta"). */
  readonly footer: ReactNode;
}

/** Entrar e Criar conta: painel da marca à esquerda e o formulário num cartão. */
export function AuthLayout({ title, description, notice, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <BrandPanel />
      <main
        id="conteudo"
        tabIndex={-1}
        className="flex items-start justify-center px-4 py-10 outline-none sm:items-center sm:px-6"
      >
        <div className="flex w-full max-w-md flex-col gap-6">
          <div className="lg:hidden">
            <Logo tone="dark" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            <p className="text-muted">{description}</p>
          </div>
          {notice}
          <div className="rounded-xl border border-divider bg-background p-6 shadow-xs">
            {children}
          </div>
          <div className="text-center text-sm">{footer}</div>
        </div>
      </main>
    </div>
  );
}
