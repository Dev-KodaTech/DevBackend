import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  btcString,
  priceString,
} from '../../../../../src/shared/interface/http/schemas/btc-string.js';
import { dateParam } from '../../../../../src/shared/interface/http/schemas/date-param.js';
import { moneyString } from '../../../../../src/shared/interface/http/schemas/money-string.js';

describe('moneyString', () => {
  it.each(['100.00', '0.01', '1', '1.5', '999999999999999.99'])('aceita "%s"', (value) => {
    expect(moneyString.safeParse(value).success).toBe(true);
  });

  it.each<unknown>(['0', '0.00', '0.0', '-5', '10.005', '1e3', '01.00', '1,00', ' 1', '', 100])(
    'rejeita %o',
    (value) => {
      expect(moneyString.safeParse(value).success).toBe(false);
    },
  );
});

describe('btcString e priceString', () => {
  it('btcString exige 8 casas', () => {
    expect(btcString.safeParse('0.00100000').success).toBe(true);
    expect(btcString.safeParse('0.001').success).toBe(false);
  });

  it('priceString exige 2 casas', () => {
    expect(priceString.safeParse('432868.00').success).toBe(true);
    expect(priceString.safeParse('432868').success).toBe(false);
  });
});

describe('dateParam', () => {
  const query = z.object({ from: dateParam });

  it('aceita "2026-10-27" e ausência', () => {
    expect(query.safeParse({ from: '2026-10-27' }).success).toBe(true);
    expect(query.safeParse({}).success).toBe(true);
  });

  it.each(['2026-13-01', '27/10/2026', '2026-02-30'])('rejeita "%s"', (value) => {
    expect(query.safeParse({ from: value }).success).toBe(false);
  });
});
