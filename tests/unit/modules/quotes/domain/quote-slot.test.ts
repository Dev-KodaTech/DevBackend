import { describe, expect, it } from 'vitest';

import { floorToSlot } from '../../../../../src/modules/quotes/domain/quote-slot.js';

describe('floorToSlot', () => {
  it.each([
    ['2026-10-27T13:27:45.123Z', '2026-10-27T13:20:00.000Z'],
    ['2026-10-27T13:20:00.000Z', '2026-10-27T13:20:00.000Z'],
    ['2026-10-27T13:29:59.999Z', '2026-10-27T13:20:00.000Z'],
    ['2026-10-27T23:59:59.999Z', '2026-10-27T23:50:00.000Z'],
  ])('%s → %s', (instant, expected) => {
    expect(floorToSlot(new Date(instant))).toEqual(new Date(expected));
  });

  it('aceita outro tamanho de slot', () => {
    expect(floorToSlot(new Date('2026-10-27T13:27:45.123Z'), 15)).toEqual(
      new Date('2026-10-27T13:15:00.000Z'),
    );
  });
});
