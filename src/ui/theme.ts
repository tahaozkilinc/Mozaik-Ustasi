import type { TileColor } from '../core/colors';
import type { CityId } from '../core/meta';

/**
 * The only place colours are defined. Canvas code reads these constants; CSS reads the
 * custom properties that applyTheme() writes, so stylesheets never hard-code a colour.
 */
export const PALETTE = {
  cream: '#f3e8d2',
  creamLight: '#fbf5e8',
  creamDeep: '#e7d6b4',
  sand: '#d6c094',
  sandDark: '#b49d70',
  grout: '#cdbb95',
  navy: '#1c2541',
  navyDeep: '#111833',
  cobalt: '#2448a2',
  turquoise: '#1f9e99',
  coral: '#cf4630',
  green: '#3f8a55',
  saffron: '#e2a038',
  white: '#fffdf7',
} as const;

export const TILE_HEX: Record<TileColor, string> = {
  cobalt: PALETTE.cobalt,
  turquoise: PALETTE.turquoise,
  coral: PALETTE.coral,
  // Iznik's manganese aubergine: a navy tile sat too close to cobalt once six colours share a board.
  aubergine: '#74366a',
  green: PALETTE.green,
  saffron: PALETTE.saffron,
};

/** Each city's home-screen sky and accent, all drawn from the palette above. */
export const CITY_TONES: Readonly<
  Record<CityId, { readonly sky: string; readonly accent: string }>
> = {
  troy: { sky: mix(PALETTE.creamLight, PALETTE.saffron, 0.16), accent: PALETTE.coral },
  ephesus: { sky: mix(PALETTE.creamLight, PALETTE.turquoise, 0.1), accent: PALETTE.turquoise },
  byzantium: { sky: mix(PALETTE.creamLight, PALETTE.saffron, 0.24), accent: PALETTE.saffron },
  konya: { sky: mix(PALETTE.creamLight, PALETTE.turquoise, 0.14), accent: PALETTE.turquoise },
  ottoman: { sky: mix(PALETTE.creamLight, PALETTE.coral, 0.1), accent: PALETTE.cobalt },
  fez: { sky: mix(PALETTE.creamLight, PALETTE.saffron, 0.28), accent: PALETTE.green },
  lisbon: {
    sky: mix(mix(PALETTE.creamLight, PALETTE.turquoise, 0.12), PALETTE.cobalt, 0.06),
    accent: PALETTE.cobalt,
  },
  puebla: { sky: mix(PALETTE.creamLight, PALETTE.coral, 0.16), accent: PALETTE.coral },
  kyoto: { sky: mix(PALETTE.creamLight, PALETTE.coral, 0.07), accent: TILE_HEX.aubergine },
  samarkand: { sky: mix(PALETTE.creamLight, PALETTE.turquoise, 0.18), accent: PALETTE.turquoise },
  delft: { sky: mix(PALETTE.creamLight, PALETTE.cobalt, 0.09), accent: PALETTE.cobalt },
  jaipur: { sky: mix(PALETTE.creamLight, PALETTE.coral, 0.2), accent: PALETTE.saffron },
  cairo: { sky: mix(PALETTE.creamLight, PALETTE.saffron, 0.32), accent: PALETTE.cobalt },
  isfahan: { sky: mix(PALETTE.creamLight, PALETTE.turquoise, 0.2), accent: PALETTE.turquoise },
  cusco: { sky: mix(PALETTE.creamLight, PALETTE.cobalt, 0.12), accent: PALETTE.coral },
  ravenna: { sky: mix(PALETTE.creamLight, PALETTE.saffron, 0.2), accent: PALETTE.cobalt },
  granada: { sky: mix(PALETTE.creamLight, PALETTE.coral, 0.14), accent: PALETTE.green },
  yogyakarta: { sky: mix(PALETTE.creamLight, PALETTE.green, 0.1), accent: TILE_HEX.aubergine },
};

export const FONT_FAMILY = '"El Messiri", "Georgia", serif';

export const TYPE_SCALE = { xs: 12, sm: 14, md: 16, lg: 20, xl: 26, xxl: 34 } as const;

export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

/** Fixed chrome around the game canvas, in CSS pixels (safe areas are added on top). */
export const GAME_TOP_BAR_HEIGHT = 56;
export const GAME_BOOSTER_BAR_HEIGHT = 82;

function channels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Linear mix; t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const ca = channels(a);
  const cb = channels(b);
  const out = ca.map((v, i) => Math.round(v + ((cb[i] ?? 0) - v) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = channels(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface TileShades {
  readonly base: string;
  readonly light: string;
  readonly dark: string;
  readonly edge: string;
  /** Low layers of a stack: same hue washed into the cream glaze. */
  readonly faded: string;
  readonly fadedEdge: string;
  /** Unpainted mosaic cell. */
  readonly ghost: string;
}

export function tileShades(color: TileColor): TileShades {
  const base = TILE_HEX[color];
  return {
    base,
    light: mix(base, PALETTE.white, 0.35),
    dark: mix(base, PALETTE.navyDeep, 0.35),
    edge: mix(base, PALETTE.navyDeep, 0.55),
    faded: mix(base, PALETTE.cream, 0.58),
    fadedEdge: mix(base, PALETTE.sandDark, 0.6),
    ghost: mix(base, PALETTE.creamLight, 0.78),
  };
}

export function applyTheme(root: HTMLElement): void {
  const vars: Record<string, string> = {
    '--cream': PALETTE.cream,
    '--cream-light': PALETTE.creamLight,
    '--cream-deep': PALETTE.creamDeep,
    '--sand': PALETTE.sand,
    '--sand-dark': PALETTE.sandDark,
    '--grout': PALETTE.grout,
    '--navy': PALETTE.navy,
    '--navy-deep': PALETTE.navyDeep,
    '--cobalt': PALETTE.cobalt,
    '--cobalt-dark': mix(PALETTE.cobalt, PALETTE.navyDeep, 0.45),
    '--turquoise': PALETTE.turquoise,
    '--turquoise-dark': mix(PALETTE.turquoise, PALETTE.navyDeep, 0.45),
    '--coral': PALETTE.coral,
    '--coral-dark': mix(PALETTE.coral, PALETTE.navyDeep, 0.4),
    '--green': PALETTE.green,
    '--aubergine': TILE_HEX.aubergine,
    '--saffron': PALETTE.saffron,
    '--saffron-dark': mix(PALETTE.saffron, PALETTE.navyDeep, 0.4),
    '--white': PALETTE.white,
    '--shadow': withAlpha(PALETTE.navyDeep, 0.25),
    '--scrim': withAlpha(PALETTE.navyDeep, 0.62),
    '--font': FONT_FAMILY,
    '--top-bar': `${GAME_TOP_BAR_HEIGHT}px`,
    '--booster-bar': `${GAME_BOOSTER_BAR_HEIGHT}px`,
  };
  for (const [name, size] of Object.entries(TYPE_SCALE)) vars[`--text-${name}`] = `${size}px`;
  for (const [name, size] of Object.entries(SPACE)) vars[`--space-${name}`] = `${size}px`;
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
}
