import { describe, expect, it } from 'vitest';
import { addBtc, btc, btcFromDecimalString, ZERO_BTC } from '../../../src/domain/bitcoin-amount';
import { ok } from '../../../src/domain/result';

describe('btcFromDecimalString', () => {
  it('converte a string da API em satoshis exatos', () => {
    expect(btcFromDecimalString('0.00100000')).toEqual(ok({ satoshis: 100000n }));
    expect(btcFromDecimalString('21000000.00000000')).toEqual(ok({ satoshis: 2100000000000000n }));
  });

  it.each(['0.0010000', '0.001000000', '-0.00100000', '0,00100000', '1', ''])(
    'recusa %j',
    (text) => {
      expect(btcFromDecimalString(text).isOk).toBe(false);
    },
  );

  it('nunca produz number', () => {
    const result = btcFromDecimalString('0.00000001');
    expect(result.isOk && typeof result.value.satoshis).toBe('bigint');
  });
});

describe('addBtc', () => {
  it('soma satoshis', () => {
    expect(addBtc(btc(1n), btc(2n))).toEqual(btc(3n));
    expect(addBtc(ZERO_BTC, btc(5n))).toEqual(btc(5n));
  });
});
