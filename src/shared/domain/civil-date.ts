import { invalidDateRange, type InvalidDateRange } from './domain-error.js';
import { err, ok, type Result } from './result.js';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/** Data civil (`YYYY-MM-DD`) sem fuso; a aritmética usa `Date.UTC`. */
export class CivilDate {
  private constructor(
    readonly year: number,
    readonly month: number,
    readonly day: number,
  ) {}

  static parse(value: string): Result<CivilDate, InvalidDateRange> {
    const match = DATE_PATTERN.exec(value);
    if (match === null) return err(invalidDateRange());

    return CivilDate.fromParts(Number(match[1]), Number(match[2]), Number(match[3]));
  }

  static fromParts(year: number, month: number, day: number): Result<CivilDate, InvalidDateRange> {
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);

    const isSameDate =
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day;

    return isSameDate ? ok(new CivilDate(year, month, day)) : err(invalidDateRange());
  }

  static daysBetweenInclusive(start: CivilDate, end: CivilDate): number {
    return (end.toEpochMs() - start.toEpochMs()) / MS_PER_DAY + 1;
  }

  addDays(days: number): CivilDate {
    const date = new Date(this.toEpochMs() + days * MS_PER_DAY);
    return new CivilDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  }

  compare(other: CivilDate): -1 | 0 | 1 {
    const difference = this.toEpochMs() - other.toEpochMs();
    if (difference === 0) return 0;
    return difference < 0 ? -1 : 1;
  }

  toString(): string {
    const year = String(this.year).padStart(4, '0');
    const month = String(this.month).padStart(2, '0');
    const day = String(this.day).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private toEpochMs(): number {
    const date = new Date(0);
    date.setUTCFullYear(this.year, this.month - 1, this.day);
    return date.getTime();
  }
}
