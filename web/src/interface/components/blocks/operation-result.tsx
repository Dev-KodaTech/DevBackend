import { notices, operationResult } from '../../i18n/messages';
import { Button } from '../ui';

export interface OperationResultItem {
  readonly label: string;
  /** Já formatado a partir da resposta da API; nunca um valor calculado no cliente. */
  readonly value: string;
}

export interface OperationResultProps {
  readonly title: string;
  readonly items: readonly OperationResultItem[];
  readonly onNewOperation: () => void;
}

/** Resultado oficial de depósito, compra ou venda, anunciado uma vez (FR-021, FR-026, FR-038). */
export function OperationResult({ title, items, onNewOperation }: OperationResultProps) {
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-lg border border-(--color-current) p-4"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {items.map(({ label, value }) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p>{notices.confirmationEmail}</p>
      <Button variant="secondary" onPress={onNewOperation} className="self-start">
        {operationResult.newOperation}
      </Button>
    </div>
  );
}
