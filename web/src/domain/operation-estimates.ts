import { divideFloor } from './integer-math';
import { money, type Money } from './money';

// Apoio às telas de operação: atalhos de valor e a fatia do disponível que o valor representa.
// São só referência visual; o resultado oficial é sempre o devolvido pela API.

/** `percent`% de `value`, arredondado para baixo em centavos (nunca pede mais que o total). */
export const percentOf = (value: Money, percent: bigint): Money =>
  money(divideFloor(value.cents * percent, 100n));

/** Quanto `part` representa de `whole`, em pontos-base; `null` quando `whole` não é positivo. */
export const shareOf = (part: Money, whole: Money): bigint | null =>
  whole.cents <= 0n ? null : divideFloor(part.cents * 10_000n, whole.cents);
