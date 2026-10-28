import type { PersistenceFailure } from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import { CivilDate } from '../../../shared/domain/civil-date.js';
import type { InvalidDateRange } from '../../../shared/domain/domain-error.js';
import type { LedgerEntry } from '../../../shared/domain/ledger-entry.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import { resolveStatementRange } from '../domain/date-range.js';
import type { StatementReader } from './statement-reader.js';

export type ListStatementInput = {
  readonly accountId: string;
  /** `YYYY-MM-DD` em America/Sao_Paulo. */
  readonly from?: string | undefined;
  readonly to?: string | undefined;
};

export type ListStatementOutput = {
  /** Intervalo resolvido (inclusivo). */
  readonly from: CivilDate;
  readonly to: CivilDate;
  /** Ordem `occurredAt`, `id` ascendente. */
  readonly entries: readonly LedgerEntry[];
};

export class ListStatement {
  constructor(
    private readonly statementReader: StatementReader,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: ListStatementInput,
  ): Promise<Result<ListStatementOutput, InvalidDateRange | PersistenceFailure>> {
    const from = parseOptional(input.from);
    if (!from.isOk) return from;
    const to = parseOptional(input.to);
    if (!to.isOk) return to;

    const range = resolveStatementRange(from.value, to.value, this.clock.today());
    if (!range.isOk) return range;
    const { start, end } = range.value;

    const entries = await this.statementReader.list(
      input.accountId,
      this.clock.startOfDay(start),
      this.clock.startOfDay(end.addDays(1)),
    );
    if (!entries.isOk) return entries;

    return ok({ from: start, to: end, entries: entries.value });
  }
}

function parseOptional(value: string | undefined): Result<CivilDate | undefined, InvalidDateRange> {
  return value === undefined ? ok(undefined) : CivilDate.parse(value);
}
