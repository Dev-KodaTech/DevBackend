import type { IdGenerator } from '../../../src/shared/application/id-generator.js';

/** UUIDs determinísticos e ordenáveis (`00000000-0000-7000-8000-000000000001`, ...). */
export class SequentialIdGenerator implements IdGenerator {
  private counter = 0;

  constructor(private readonly prefix = '00000000') {}

  next(): string {
    this.counter += 1;
    return `${this.prefix}-0000-7000-8000-${this.counter.toString(16).padStart(12, '0')}`;
  }
}
