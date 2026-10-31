import { useId } from 'react';
import { notices, operationResult } from '../../i18n/messages';
import { Button } from '../ui';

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
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
      {items.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ResultSection({ section }: { section: OperationResultSection }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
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
      className="flex flex-col gap-3 rounded-lg border border-(--color-current) p-4"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <ItemList items={items} />
      {sections.map((section) => (
        <ResultSection key={section.title} section={section} />
      ))}
      <p>{notices.confirmationEmail}</p>
      <Button variant="secondary" onPress={onNewOperation} className="self-start">
        {operationResult.newOperation}
      </Button>
    </div>
  );
}
