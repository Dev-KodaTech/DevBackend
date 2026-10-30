// A divisão nativa de bigint trunca em direção a zero; estas funções fixam o sentido do
// arredondamento exigido por cada derivação (data-model.md, "Operações inteiras").

/** Divisão arredondada para −∞. */
export const divideFloor = (a: bigint, b: bigint): bigint => {
  const quotient = a / b;
  const hasRemainder = a % b !== 0n;
  return hasRemainder && a < 0n !== b < 0n ? quotient - 1n : quotient;
};

/** Divisão arredondada para +∞ (operandos positivos). */
export const divideCeil = (a: bigint, b: bigint): bigint => (a + b - 1n) / b;

/** Divisão nativa; usar só com operandos ≥ 0, onde equivale a floor. */
export const divideTrunc = (a: bigint, b: bigint): bigint => a / b;
