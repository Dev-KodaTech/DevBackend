import { useId } from 'react';
import { notices, operationResult } from '../../i18n/messages';
import { Button } from '../ui/button';
import { CheckIcon, MailIcon } from '../ui/icons';

export interface OperationResultItem {
  readonly label: string;
  /** Já formatado a partir da resposta da API; nunca um valor calculado no cliente. */
  readonly value: string;
}

export interface OperationResultSection {
  readonly title: string;
  readonly items: readonly OperationResultItem[];
}

export interface OperationResultProps {
  readonly title: string;
  readonly items: readonly OperationResultItem[];
  /** Seções adicionais do resultado (ex.: reinvestimento da venda). */
  readonly sections?: readonly OperationResultSection[];
  readonly onNewOperation: () => void;
}

function ItemList({ items }: { items: readonly OperationResultItem[] }) {
  return (
    <dl className="flex flex-col divide-y divide-divider">
      {items.map(({ label, value }) => (
        <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ResultSection({ section }: { section: OperationResultSection }) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-1 rounded-lg bg-surface px-4 pt-3 pb-1"
    >
      <h3 id={headingId} className="font-semibold">
        {section.title}
      </h3>
      <ItemList items={section.items} />
    </section>
  );
}

/** Resultado oficial de depósito, compra ou venda, anunciado uma vez (FR-021, FR-026, FR-038). */
export function OperationResult({
  title,
  items,
  sections = [],
  onNewOperation,
}: OperationResultProps) {
  return (
    <div
      role="status"
      className="flex max-w-2xl flex-col gap-4 rounded-xl border border-divider bg-background p-5 shadow-xs md:p-6"
    >
      <h2 className="flex items-center gap-3 text-lg font-semibold">
        <span
          aria-hidden="true"
          className="flex size-9 items-center justify-center rounded-full bg-up-soft text-up"
        >
          <CheckIcon className="size-5" />
        </span>
        {title}
      </h2>
      <ItemList items={items} />
      {sections.map((section) => (
        <ResultSection key={section.title} section={section} />
      ))}
      <p className="flex items-center gap-2 rounded-lg bg-surface p-3 text-sm text-muted">
        <MailIcon />
        {notices.confirmationEmail}
      </p>
      <Button variant="secondary" onPress={onNewOperation} className="self-start">
        {operationResult.newOperation}
      </Button>
    </div>
  );
}
