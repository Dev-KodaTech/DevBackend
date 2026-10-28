import { describe, expect, it } from 'vitest';

import { BtcPrice, Quote } from '../../../../src/shared/domain/quote.js';

const price = (centsPerBtc: bigint): BtcPrice => {
  const result = BtcPrice.fromCentsPerBtc(centsPerBtc);
  if (!result.isOk) throw new Error(`esperava ok para ${centsPerBtc}`);
  return result.value;
};

describe('BtcPrice', () => {
  it('exige centsPerBtc > 0', () => {
    expect(BtcPrice.fromCentsPerBtc(0n).isOk).toBe(false);
    expect(BtcPrice.fromCentsPerBtc(-1n).isOk).toBe(false);
    expect(price(1n).centsPerBtc).toBe(1n);
  });

  it('formata com 2 casas', () => {
    expect(price(43286800n).toDecimalString()).toBe('432868.00');
    expect(price(43286812n).toDecimalString()).toBe('432868.12');
  });
});

describe('Quote', () => {
  const fetchedAt = new Date('2026-10-27T13:00:00.000Z');
  const quotedAt = new Date('2026-10-27T12:59:50.000Z');

  const quote = (): Quote => {
    const result = Quote.create({
      buyPrice: price(43286800n),
      sellPrice: price(43286900n),
      quotedAt,
      fetchedAt,
    });
    if (!result.isOk) throw new Error('esperava ok');
    return result.value;
  };

  it('aceita buyPrice ≤ sellPrice', () => {
    const same = Quote.create({
      buyPrice: price(100n),
      sellPrice: price(100n),
      quotedAt,
      fetchedAt,
    });

    expect(same.isOk).toBe(true);
    expect(quote().buyPrice.centsPerBtc).toBe(43286800n);
    expect(quote().sellPrice.centsPerBtc).toBe(43286900n);
    expect(quote().quotedAt).toEqual(quotedAt);
    expect(quote().fetchedAt).toEqual(fetchedAt);
  });

  it('rejeita buyPrice > sellPrice', () => {
    const result = Quote.create({
      buyPrice: price(101n),
      sellPrice: price(100n),
      quotedAt,
      fetchedAt,
    });

    expect(result.isOk).toBe(false);
    if (!result.isOk) expect(result.error).toEqual({ kind: 'InvalidQuote' });
  });

  it('isFresh é verdadeiro com idade de exatamente 60 s', () => {
    expect(quote().isFresh(new Date(fetchedAt.getTime() + 60_000), 60_000)).toBe(true);
  });

  it('isFresh é falso com idade de 60,001 s', () => {
    expect(quote().isFresh(new Date(fetchedAt.getTime() + 60_001), 60_000)).toBe(false);
  });

  it('a idade é medida por fetchedAt, não por quotedAt', () => {
    expect(quote().isFresh(new Date(quotedAt.getTime() + 65_000), 60_000)).toBe(true);
  });
});
