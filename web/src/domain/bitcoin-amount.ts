import { err, ok, type Result } from './result';

/** Quantidade de BTC como satoshis inteiros; nunca `number`. */
export interface BitcoinAmount {
  readonly satoshis: bigint;
}

const API_BTC = /^(\d+)\.(\d{8})$/;

export const btc = (satoshis: bigint): BitcoinAmount => ({ satoshis });

export const ZERO_BTC: BitcoinAmount = btc(0n);

/** Converte a string da API (`"0.00100000"`) sem passar por ponto flutuante. */
export const btcFromDecimalString = (text: string): Result<BitcoinAmount, 'InvalidBtcString'> => {
  const match = API_BTC.exec(text);
  if (!match) return err('InvalidBtcString');
  const [, integer = '', fraction = ''] = match;
  return ok(btc(BigInt(integer + fraction)));
};

export const addBtc = (a: BitcoinAmount, b: BitcoinAmount): BitcoinAmount =>
  btc(a.satoshis + b.satoshis);
