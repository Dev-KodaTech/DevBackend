import { describe, expect, it } from 'vitest';
import { btc } from '../../../src/domain/bitcoin-amount';
import type { Investment, Position } from '../../../src/domain/models';
import { money } from '../../../src/domain/money';
import {
  allocate,
  availableForRedemption,
  directionFromPercentString,
  summarize,
  totalBitcoin,
} from '../../../src/domain/wallet-summary';

// SC-011: totais exatos em centavos e variação arredondada para −∞ em 2 casas.

const investment = (invested: bigint, gross: bigint, id = 'a'): Investment => ({
  id,
  purchasedAt: new Date('2026-10-20T13:00:00.000Z'),
  amountInvested: money(invested),
  btcAmount: btc(157142n),
  purchasePrice: money(31818182n),
  priceVariationPercent: '0.00',
  currentGrossValue: money(gross),
});

describe('summarize', () => {
  it('lista vazia → null (a tela mostra o convite para comprar)', () => {
    expect(summarize([])).toBeNull();
  });

  it('1000,00 → 1012,34: resultado +R$ 12,34 e +1,23% (arredonda para baixo)', () => {
    const summary = summarize([investment(100000n, 101234n)]);
    expect(summary?.result).toEqual(money(1234n));
    expect(summary?.variationBp).toBe(123n);
    expect(summary?.direction).toBe('up');
  });

  it('1000,00 → 987,61: resultado −R$ 12,39 e −1,24% (arredonda para −∞)', () => {
    const summary = summarize([investment(100000n, 98761n)]);
    expect(summary?.result).toEqual(money(-1239n));
    expect(summary?.variationBp).toBe(-124n);
    expect(summary?.direction).toBe('down');
  });

  it('500,00 → 550,00: resultado +R$ 50,00 e +10,00%', () => {
    const summary = summarize([investment(50000n, 55000n)]);
    expect(summary).toEqual({
      totalInvested: money(50000n),
      currentGrossValue: money(55000n),
      result: money(5000n),
      variationBp: 1000n,
      direction: 'up',
    });
  });

  it('soma exata de vários investimentos: (500 + 240) → (550 + 300)', () => {
    const summary = summarize([investment(50000n, 55000n, 'a'), investment(24000n, 30000n, 'b')]);
    expect(summary?.totalInvested).toEqual(money(74000n));
    expect(summary?.currentGrossValue).toEqual(money(85000n));
    expect(summary?.result).toEqual(money(11000n));
  });

  it('resultado zero exato → flat e 0 bp', () => {
    const summary = summarize([investment(50000n, 50000n)]);
    expect(summary?.direction).toBe('flat');
    expect(summary?.variationBp).toBe(0n);
    expect(summary?.result).toEqual(money(0n));
  });

  it('total investido zero (impossível pelo contrato) → variação indefinida', () => {
    const summary = summarize([investment(0n, 100n)]);
    expect(summary?.variationBp).toBeUndefined();
    expect(summary?.direction).toBe('up');
  });

  it('nunca produz number', () => {
    const summary = summarize([investment(100000n, 101234n)]);
    expect(typeof summary?.totalInvested.cents).toBe('bigint');
    expect(typeof summary?.currentGrossValue.cents).toBe('bigint');
    expect(typeof summary?.result.cents).toBe('bigint');
    expect(typeof summary?.variationBp).toBe('bigint');
  });
});

describe('directionFromPercentString', () => {
  it('"10.00" → alta, "-1.00" → queda, "0.00" → estável (sem reconversão numérica)', () => {
    expect(directionFromPercentString('10.00')).toBe('up');
    expect(directionFromPercentString('0.01')).toBe('up');
    expect(directionFromPercentString('-1.00')).toBe('down');
    expect(directionFromPercentString('-0.01')).toBe('down');
    expect(directionFromPercentString('0.00')).toBe('flat');
  });
});

describe('availableForRedemption', () => {
  const position = (investments: Investment[]): Position => ({
    investments,
    quote: { buyPrice: money(35000000n), quotedAt: new Date('2026-10-30T17:00:00.000Z') },
  });

  it('soma exata dos valores brutos atuais: 400,00 + 300,00 → R$ 700,00', () => {
    expect(
      availableForRedemption(
        position([investment(50000n, 40000n, 'a'), investment(24000n, 30000n, 'b')]),
      ),
    ).toEqual(money(70000n));
  });

  it('centavos sem arredondamento: 0,01 + 0,02 → R$ 0,03', () => {
    expect(
      availableForRedemption(position([investment(1n, 1n, 'a'), investment(2n, 2n, 'b')])),
    ).toEqual(money(3n));
  });

  it('posição vazia → R$ 0,00', () => {
    expect(availableForRedemption(position([]))).toEqual(money(0n));
  });
});

describe('allocate', () => {
  it('saldo 50.491,86 + BTC 7.852,30 → patrimônio 58.344,16; 86,54% em reais e 13,46% em BTC', () => {
    expect(allocate(money(5049186n), money(785230n))).toEqual({
      total: money(5834416n),
      cashShareBp: 8654n,
      bitcoinShareBp: 1346n,
    });
  });

  it('as duas partes somam sempre 100,00%', () => {
    const result = allocate(money(1n), money(2n));
    expect(result?.cashShareBp).toBe(3333n);
    expect(result?.bitcoinShareBp).toBe(6667n);
  });

  it('só reais → 100% em reais', () => {
    expect(allocate(money(18000n), money(0n))).toEqual({
      total: money(18000n),
      cashShareBp: 10_000n,
      bitcoinShareBp: 0n,
    });
  });

  it('patrimônio zero → null (nada a dividir)', () => {
    expect(allocate(money(0n), money(0n))).toBeNull();
  });
});

describe('totalBitcoin', () => {
  it('soma exata em satoshis', () => {
    const a = { ...investment(1n, 1n, 'a'), btcAmount: btc(2351631n) };
    const b = { ...investment(1n, 1n, 'b'), btcAmount: btc(1n) };
    expect(totalBitcoin([a, b])).toEqual(btc(2351632n));
  });

  it('lista vazia → 0 BTC', () => {
    expect(totalBitcoin([])).toEqual(btc(0n));
  });
});
