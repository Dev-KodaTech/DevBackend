/** Divisão inteira com piso. Operandos positivos (`divisor > 0`, `dividend ≥ 0`). */
export function divideFloor(dividend: bigint, divisor: bigint): bigint {
  return dividend / divisor;
}

/** Divisão inteira com teto. Operandos positivos (`divisor > 0`, `dividend ≥ 0`). */
export function divideCeil(dividend: bigint, divisor: bigint): bigint {
  const quotient = dividend / divisor;
  return dividend % divisor === 0n ? quotient : quotient + 1n;
}
