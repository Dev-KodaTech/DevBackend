import { describe, expect, it } from 'vitest';
import { isValidCivilDate } from '../../../src/domain/models';

describe('isValidCivilDate', () => {
  it.each(['2026-10-01', '2028-02-29', '2026-12-31'])('aceita %s', (text) => {
    expect(isValidCivilDate(text)).toBe(true);
  });

  it.each(['2026-02-31', '2027-02-29', '2026-13-01', '2026-1-01', '01/10/2026', ''])(
    'recusa %j',
    (text) => {
      expect(isValidCivilDate(text)).toBe(false);
    },
  );
});
