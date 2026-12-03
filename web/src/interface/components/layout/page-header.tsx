import type { ReactNode } from 'react';

export interface PageHeaderProps {
  readonly title: string;
  readonly description?: string;
  /** Conteúdo à direita do título (ex.: etapas da operação). */
  readonly children?: ReactNode;
}

/** Título da tela (`h1`) com uma linha de apoio. */
export function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description !== undefined && <p className="text-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}
