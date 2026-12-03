import type { ReactNode } from 'react';
import {
  formatBtc,
  formatDate,
  formatDateTime,
  formatMoney,
  formatTime,
} from '../../../domain/format';
import type { StatementEntry } from '../../../domain/models';
import { entryTypes, statement as labels, states } from '../../i18n/messages';
import { MD_UP, useMediaQuery } from '../layout/use-media-query';
import { Cell, Column, Row, Table, TableBody, TableHeader } from '../ui/table';
import { VisuallyHidden } from '../ui/visually-hidden';
import { EntryTypeIcon } from './entry-type-icon';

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
        <Column align="end">{labels.amount}</Column>
        <Column align="end">{labels.btcAmount}</Column>
        <Column align="end">{labels.price}</Column>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <Row key={entry.id} id={entry.id}>
            <Cell>
              <span className="flex items-center gap-3 font-semibold">
                <EntryTypeIcon type={entry.type} size="sm" />
                {entryTypes[entry.type]}
              </span>
            </Cell>
            <Cell>
              <span className="text-muted">{formatDate(entry.occurredAt)}</span>{' '}
              {formatTime(entry.occurredAt)}
            </Cell>
            <Cell align="end">
              <span className="font-semibold">{formatMoney(entry.amount)}</span>
            </Cell>
            <Cell align="end">
              <OrNotApplicable>{btcOf(entry)}</OrNotApplicable>
            </Cell>
            <Cell align="end">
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
        <li key={entry.id} className="rounded-lg border border-divider p-4">
          <p className="flex items-center gap-3">
            <EntryTypeIcon type={entry.type} size="sm" />
            <span className="flex flex-col">
              <span className="font-semibold">{entryTypes[entry.type]}</span>
              <span className="text-sm text-muted">{formatDateTime(entry.occurredAt)}</span>
            </span>
          </p>
          <dl className="mt-3 flex flex-col gap-1">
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
