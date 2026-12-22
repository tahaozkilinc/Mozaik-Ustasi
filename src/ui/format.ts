/** Grouped digits in the player's language, e.g. 12.350 in Turkish and 12,350 in English. */
export function formatNumber(value: number, locale: string): string {
  try {
    return new Intl.NumberFormat(locale).format(value);
  } catch {
    return String(value);
  }
}
