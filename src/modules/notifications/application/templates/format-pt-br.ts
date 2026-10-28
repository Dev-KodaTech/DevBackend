/** Agrupa os milhares com `.` (`"1500000"` → `"1.500.000"`). */
function groupThousands(integerPart: string): string {
  return integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Troca o separador decimal por `,` e agrupa os milhares, sem converter para número. */
function toPtBrDecimal(decimalString: string): string {
  const [integerPart = '0', fractionPart] = decimalString.split('.');
  const grouped = groupThousands(integerPart);
  return fractionPart === undefined ? grouped : `${grouped},${fractionPart}`;
}

/** `"1500000.50"` → `"R$ 1.500.000,50"`. */
export function formatBrl(decimalString: string): string {
  return `R$ ${toPtBrDecimal(decimalString)}`;
}

/** `"0.00040000"` → `"0,00040000 BTC"`. */
export function formatBtc(decimalString: string): string {
  return `${toPtBrDecimal(decimalString)} BTC`;
}
