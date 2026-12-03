import { cx } from '../ui/class-names';

export interface SummaryRow {
  readonly label: string;
  readonly value: string;
  /** Classe de cor do valor (ex.: `text-up`); o texto do valor já traz o sinal. */
  readonly tone?: string;
  /** Linha de total: rótulo e valor em destaque. */
  readonly emphasis?: boolean;
}

/** Linhas rótulo → valor de um resumo ou estimativa calculados no cliente. */
export function SummaryList({ rows }: { rows: readonly SummaryRow[] }) {
  return (
    <dl className="flex flex-col divide-y divide-divider">
      {rows.map(({ label, value, tone, emphasis = false }) => (
        <div
          key={label}
          className={cx(
            'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1',
            emphasis ? 'pt-4 pb-1' : 'py-3',
          )}
        >
          <dt className={emphasis ? 'font-semibold' : 'text-sm text-muted'}>{label}</dt>
          <dd
            className={cx(
              'tabular-nums',
              emphasis ? 'text-2xl font-bold tracking-tight' : 'font-semibold',
              tone,
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
