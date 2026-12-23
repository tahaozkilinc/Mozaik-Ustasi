/*
 * The app's mark: an Iznik tulip laid in 7x7 big glazed tiles. Shared by the app icon
 * (tools/iconArt.ts) and the intro, so both always show the same mosaic.
 */

/** One letter per tile: c coral, s saffron, g green, '.' the cream ground. */
export const TULIP: readonly string[] = [
  '.c.c.c.',
  '.ccscc.',
  '.ccscc.',
  '..ccc..',
  '.g.g.g.',
  '..ggg..',
  '...g...',
];

export type GlazeName = 'coral' | 'saffron' | 'green' | 'ground';

export const LETTER: Readonly<Record<string, GlazeName>> = {
  c: 'coral',
  s: 'saffron',
  g: 'green',
  '.': 'ground',
};

/** Face (light, base) and side colour of each tile, as the game shades them. */
export const GLAZE: Readonly<Record<GlazeName, { light: string; base: string; side: string }>> = {
  coral: { light: '#f47c60', base: '#c63d28', side: '#7a2214' },
  saffron: { light: '#f8cd6c', base: '#e2a038', side: '#93600f' },
  green: { light: '#63b979', base: '#3f8a55', side: '#224f31' },
  ground: { light: '#fffbf2', base: '#efe2c4', side: '#c4ad80' },
};
