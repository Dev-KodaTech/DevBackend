const MS_PER_MINUTE = 60_000;

/** Início do slot (UTC) que contém `instant`: `13:27:45.123Z` → `13:20:00.000Z`. */
export function floorToSlot(instant: Date, slotMinutes = 10): Date {
  const slotMs = slotMinutes * MS_PER_MINUTE;
  return new Date(Math.floor(instant.getTime() / slotMs) * slotMs);
}
