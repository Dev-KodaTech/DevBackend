// Cotação padrão: venda R$ 500.000,00 / compra R$ 350.000,00 às 13:10 (America/Sao_Paulo).
export const quoteCurrent = {
  buyPrice: '350000.00',
  sellPrice: '500000.00',
  quotedAt: '2026-10-30T16:10:00.000Z',
};

/** Cotação alternativa às 13:11: compra de R$ 500,00 → 0,00096153 BTC. */
export const quote520k = {
  buyPrice: '364000.00',
  sellPrice: '520000.00',
  quotedAt: '2026-10-30T16:11:00.000Z',
};

/** Cotação da Venda: compra R$ 350.000,00 às 14:00. */
export const quoteAt14h = {
  buyPrice: '350000.00',
  sellPrice: '500000.00',
  quotedAt: '2026-10-30T17:00:00.000Z',
};

const SLOT_MS = 10 * 60 * 1000;

const reais = (cents: number): string =>
  `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;

const pointAt = (slotMs: number, index: number) => {
  const buyCents = 35_000_000 + index * 1_000;
  return {
    slotAt: new Date(slotMs).toISOString(),
    buyPrice: reais(buyCents),
    sellPrice: reais(buyCents + 15_000_000),
  };
};

const slotsEndingAt = (endIso: string, count: number) => {
  const end = Date.parse(endIso);
  return Array.from({ length: count }, (_, i) => pointAt(end - (count - 1 - i) * SLOT_MS, i));
};

/** 144 pontos (24 h) terminando às 13:10 BRT. */
export const historyFull = { points: slotsEndingAt('2026-10-30T16:10:00.000Z', 144) };

/** 140 pontos com lacuna de 40 min: sem registro entre 13:10 e 13:50 BRT. */
export const historyWithGap = {
  points: slotsEndingAt('2026-10-30T19:00:00.000Z', 143).filter(
    ({ slotAt }) =>
      ![
        '2026-10-30T16:20:00.000Z',
        '2026-10-30T16:30:00.000Z',
        '2026-10-30T16:40:00.000Z',
      ].includes(slotAt),
  ),
};

export const historySinglePoint = { points: slotsEndingAt('2026-10-30T16:10:00.000Z', 1) };

export const historyEmpty = { points: [] };
