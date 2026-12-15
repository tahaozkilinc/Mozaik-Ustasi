export const TILE_COLORS = ['cobalt', 'turquoise', 'coral', 'navy', 'green', 'saffron'] as const;

export type TileColor = (typeof TILE_COLORS)[number];

export function isTileColor(value: unknown): value is TileColor {
  return typeof value === 'string' && (TILE_COLORS as readonly string[]).includes(value);
}
