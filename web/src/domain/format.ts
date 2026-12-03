import type { BitcoinAmount } from './bitcoin-amount';
import type { Money } from './money';

// Formatação pt-BR exata a partir de bigint: o valor inteiro nunca vira `number`
// (research.md §10). Datas sempre em America/Sao_Paulo, independentemente do fuso do aparelho.

const MINUS = '−';
const TIME_ZONE = 'America/Sao_Paulo';

const groupThousands = (digits: string): string => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Divide um inteiro escalado em parte inteira agrupada e fração com `scale` dígitos. */
const splitScaled = (value: bigint, scale: number): { integer: string; fraction: string } => {
  const digits = (value < 0n ? -value : value).toString().padStart(scale + 1, '0');
  return {
    integer: groupThousands(digits.slice(0, -scale)),
    fraction: digits.slice(-scale),
  };
};

const unsignedMoney = (cents: bigint): string => {
  const { integer, fraction } = splitScaled(cents, 2);
  return `R$ ${integer},${fraction}`;
};

/** `R$ 1.234,56`; negativos com sinal de menos tipográfico. */
export const formatMoney = ({ cents }: Money): string =>
  `${cents < 0n ? MINUS : ''}${unsignedMoney(cents)}`;

/** `+R$ 50,00`, `−R$ 12,39`, `R$ 0,00` (zero sem sinal). */
export const formatSignedMoney = ({ cents }: Money): string => {
  const sign = cents > 0n ? '+' : cents < 0n ? MINUS : '';
  return `${sign}${unsignedMoney(cents)}`;
};

/** `0,00100000 BTC`. */
export const formatBtc = ({ satoshis }: BitcoinAmount): string => {
  const { integer, fraction } = splitScaled(satoshis, 8);
  return `${satoshis < 0n ? MINUS : ''}${integer},${fraction} BTC`;
};

const signedPercent = (hundredths: bigint): string => {
  const sign = hundredths > 0n ? '+' : hundredths < 0n ? MINUS : '';
  const { integer, fraction } = splitScaled(hundredths, 2);
  return `${sign}${integer},${fraction}%`;
};

/** Pontos-base (1 bp = 0,01 %) → `+1,23%`, `−1,24%`, `0,00%`. */
export const formatBasisPoints = (bp: bigint): string => signedPercent(bp);

/** Participação em pontos-base, sem sinal → `86,54%`. */
export const formatShare = (bp: bigint): string => {
  const { integer, fraction } = splitScaled(bp, 2);
  return `${integer},${fraction}%`;
};

/** Percentual da API (`"-1.00"`) → `−1,00%`, sem reconversão numérica. */
export const formatPercentString = (text: string): string => {
  const isNegative = text.startsWith('-');
  const [integer = '0', fraction = '00'] = text.replace(/^-/, '').split('.');
  const hundredths = BigInt(integer + fraction);
  return signedPercent(isNegative ? -hundredths : hundredths);
};

const dateTimeFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const partsOf = (instant: Date): Record<string, string> =>
  Object.fromEntries(
    dateTimeFormat.formatToParts(instant).map((part) => [part.type, part.value] as const),
  );

/** `30/10/2026`. */
export const formatDate = (instant: Date): string => {
  const { day = '', month = '', year = '' } = partsOf(instant);
  return `${day}/${month}/${year}`;
};

/** `13:10`. */
export const formatTime = (instant: Date): string => {
  const { hour = '', minute = '' } = partsOf(instant);
  return `${hour}:${minute}`;
};

/** `30/10/2026 13:10`. */
export const formatDateTime = (instant: Date): string =>
  `${formatDate(instant)} ${formatTime(instant)}`;

/** Data civil `YYYY-MM-DD` → `dd/mm/aaaa`, sem conversão de fuso. */
export const formatCivilDate = (date: string): string => {
  const [year = '', month = '', day = ''] = date.split('-');
  return `${day}/${month}/${year}`;
};
