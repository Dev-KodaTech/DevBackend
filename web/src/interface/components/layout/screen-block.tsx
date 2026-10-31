import { useId, type ReactNode } from 'react';

/** Bloco independente de uma tela: `section` rotulada pelo próprio `h2`. */
export function ScreenBlock({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-divider p-4"
    >
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}
