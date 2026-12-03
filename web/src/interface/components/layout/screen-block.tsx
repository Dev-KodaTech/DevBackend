import { useId, type ReactNode } from 'react';
import { cx } from '../ui/class-names';

/** Bloco independente de uma tela: `section` rotulada pelo próprio `h2`. */
export function ScreenBlock({
  title,
  children,
  className,
  headerAside,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  /** Conteúdo ao lado do título (ex.: um selo). */
  headerAside?: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cx(
        'flex min-w-0 flex-col gap-4 rounded-xl border border-divider bg-background p-5 shadow-xs md:p-6',
        className,
      )}
    >
      {headerAside === undefined ? (
        <h2 id={headingId} className="text-base font-semibold">
          {title}
        </h2>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={headingId} className="text-base font-semibold">
            {title}
          </h2>
          {headerAside}
        </div>
      )}
      {children}
    </section>
  );
}
