import type { ReactNode } from 'react';
import { formatBtc, formatDateTime, formatMoney } from '../../../domain/format';
import type { StatementEntry } from '../../../domain/models';
import { entryTypes, statement as labels, states } from '../../i18n/messages';
import { MD_UP, useMediaQuery } from '../layout/use-media-query';
import { Cell, Column, Row, Table, TableBody, TableHeader, VisuallyHidden } from '../ui';

/** Depósito não tem BTC nem cotação: "—" na tela, "não se aplica" para o leitor de tela. */
function OrNotApplicable({ children }: { children: ReactNode }) {
  if (children !== null) return children;
  return (
    <>
      <span aria-hidden="true">—</span>
      <VisuallyHidden>{states.notApplicable}</VisuallyHidden>
    </>
  );
}

const btcOf = (entry: StatementEntry) =>
  entry.btcAmount === null ? null : formatBtc(entry.btcAmount);
const priceOf = (entry: StatementEntry) => (entry.price === null ? null : formatMoney(entry.price));

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}

function EntryTable({ entries }: { entries: readonly StatementEntry[] }) {
  return (
    <Table caption={labels.caption}>
      <TableHeader>
        <Column isRowHeader>{labels.type}</Column>
        <Column>{labels.occurredAt}</Column>
        <Column>{labels.amount}</Column>
        <Column>{labels.btcAmount}</Column>
        <Column>{labels.price}</Column>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <Row key={entry.id} id={entry.id}>
            <Cell>{entryTypes[entry.type]}</Cell>
            <Cell>{formatDateTime(entry.occurredAt)}</Cell>
            <Cell>{formatMoney(entry.amount)}</Cell>
            <Cell>
              <OrNotApplicable>{btcOf(entry)}</OrNotApplicable>
            </Cell>
            <Cell>
              <OrNotApplicable>{priceOf(entry)}</OrNotApplicable>
            </Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  );
}

function EntryCards({ entries }: { entries: readonly StatementEntry[] }) {
  return (
    <ul aria-label={labels.caption} className="flex flex-col gap-3">
      {entries.map((entry) => (
        <li key={entry.id} className="rounded-md border border-divider p-3">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium">{entryTypes[entry.type]}</span>
            <span className="text-sm text-muted">{formatDateTime(entry.occurredAt)}</span>
          </p>
          <dl className="mt-1 flex flex-col gap-1">
            <Item label={labels.amount}>{formatMoney(entry.amount)}</Item>
            <Item label={labels.btcAmount}>
              <OrNotApplicable>{btcOf(entry)}</OrNotApplicable>
            </Item>
            <Item label={labels.price}>
              <OrNotApplicable>{priceOf(entry)}</OrNotApplicable>
            </Item>
          </dl>
        </li>
      ))}
    </ul>
  );
}

export interface StatementListProps {
  /** Já ordenadas da mais recente para a mais antiga (`sortNewestFirst`). */
  readonly entries: readonly StatementEntry[];
}

/**
 * Movimentações com tipo em português, data/hora BRT e valores exatamente como devolvidos.
 * Tabela a partir de 768 px e cartões abaixo disso; só a forma visível chega ao leitor de tela.
 */
export function StatementList({ entries }: StatementListProps) {
  const isWide = useMediaQuery(MD_UP);
  return (
    <>
      <div aria-hidden={!isWide} className="hidden overflow-x-auto md:block">
        <EntryTable entries={entries} />
      </div>
      <div aria-hidden={isWide} className="md:hidden">
        <EntryCards entries={entries} />
      </div>
    </>
  );
}
