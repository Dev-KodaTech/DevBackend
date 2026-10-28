/** Formata um inteiro não negativo em unidades mínimas como decimal com `scale` casas. */
export function formatScaled(value: bigint, scale: number): string {
  const factor = 10n ** BigInt(scale);
  const fraction = (value % factor).toString().padStart(scale, '0');
  return `${value / factor}.${fraction}`;
}
