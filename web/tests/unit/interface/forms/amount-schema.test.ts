import { describe, expect, it } from 'vitest';
import { amountSchema } from '../../../../src/interface/forms/amount-schema';

const messageOf = (input: string) => {
  const result = amountSchema.safeParse(input);
  return result.success ? undefined : result.error.issues.map((issue) => issue.message);
};

describe('amountSchema', () => {
  it.each([
    ['', 'Informe um valor'],
    ['   ', 'Informe um valor'],
    ['10,005', 'Use no máximo 2 casas decimais'],
    ['0', 'Informe um valor maior que zero'],
    ['0,00', 'Informe um valor maior que zero'],
    ['-5', 'Use o formato 1.234,56'],
    ['1234.56', 'Use o formato 1.234,56'],
    ['1234567890123456', 'Valor grande demais'],
  ])('"%s" → "%s"', (input, message) => {
    expect(messageOf(input)).toEqual([message]);
  });

  it('saída transformada é Money com centavos exatos', () => {
    expect(amountSchema.parse('1.234,56')).toEqual({ cents: 123456n });
    expect(amountSchema.parse('1.000.000,00')).toEqual({ cents: 100000000n });
  });
});
