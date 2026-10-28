import { describe, expect, it } from 'vitest';

import {
  formatBrl,
  formatBtc,
} from '../../../../../../src/modules/notifications/application/templates/format-pt-br.js';

describe('formatBrl', () => {
  it.each([
    ['200.00', 'R$ 200,00'],
    ['1500000.50', 'R$ 1.500.000,50'],
    ['0.05', 'R$ 0,05'],
    ['1000.00', 'R$ 1.000,00'],
    ['999.99', 'R$ 999,99'],
    ['123456789012345.67', 'R$ 123.456.789.012.345,67'],
  ])('%s → %s', (value, expected) => {
    expect(formatBrl(value)).toBe(expected);
  });
});

describe('formatBtc', () => {
  it.each([
    ['0.00040000', '0,00040000 BTC'],
    ['1.00000000', '1,00000000 BTC'],
    ['21000000.00000001', '21.000.000,00000001 BTC'],
  ])('%s → %s', (value, expected) => {
    expect(formatBtc(value)).toBe(expected);
  });
});
