import type { CityId } from '../../../core/meta';
import { CITY_TONES, mix, PALETTE as P } from '../../theme';

/** The light the world is painted in. It follows the player's clock unless they turn that off. */
export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';
export const SKY_PHASES: readonly SkyPhase[] = ['dawn', 'day', 'dusk', 'night'];

/** Local hour (with minutes as a fraction) to phase: dawn 5:30-7:30, dusk 17:30-19:30. */
export function skyPhase(date: Date): SkyPhase {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= 5.5 && hour < 7.5) return 'dawn';
  if (hour >= 7.5 && hour < 17.5) return 'day';
  if (hour >= 17.5 && hour < 19.5) return 'dusk';
  return 'night';
}

export interface Sky {
  readonly phase: SkyPhase;
  /** Zenith, middle and horizon colours of the sky gradient. */
  readonly top: string;
  readonly mid: string;
  readonly low: string;
  /** Air between the viewer and far land; far ranges fade into it. */
  readonly haze: string;
  /** Light on ridges and water facing the sun. */
  readonly rim: string;
  /** The sun (or the moon at night) and its halo. */
  readonly sun: string;
  readonly halo: string;
  /** Sun position as fractions of the sky's width and height. */
  readonly sunAt: { readonly x: number; readonly y: number };
  readonly sunSize: number;
  /** How much of the night blue is laid over the land. */
  readonly dark: number;
  /** Ink for text set on this sky. */
  readonly ink: string;
  readonly clouds: string;
  readonly cloudShade: string;
}

const NIGHT = mix(P.navyDeep, P.cobalt, 0.18);

/** Each city's own air: a warm desert, a cool polder, a misty Kyoto. */
const AIR: Readonly<Partial<Record<CityId, { warm: number; cool: number }>>> = {
  cairo: { warm: 0.22, cool: 0 },
  fez: { warm: 0.16, cool: 0 },
  jaipur: { warm: 0.18, cool: 0 },
  puebla: { warm: 0.1, cool: 0 },
  samarkand: { warm: 0.12, cool: 0 },
  isfahan: { warm: 0.12, cool: 0 },
  delft: { warm: 0, cool: 0.16 },
  lisbon: { warm: 0, cool: 0.08 },
  kyoto: { warm: 0, cool: 0.06 },
  cusco: { warm: 0, cool: 0.12 },
  byzantium: { warm: 0.04, cool: 0.04 },
};

export function skyFor(city: CityId, phase: SkyPhase): Sky {
  const tone = CITY_TONES[city].sky;
  const air = AIR[city] ?? { warm: 0.06, cool: 0 };
  const warm = (c: string): string => mix(mix(c, P.saffron, air.warm), P.cobalt, air.cool * 0.5);
  switch (phase) {
    case 'dawn':
      return {
        phase,
        top: mix(mix(P.navy, P.turquoise, 0.35), P.creamLight, 0.18),
        mid: mix(P.coral, P.creamLight, 0.55),
        low: warm(mix(P.saffron, P.creamLight, 0.55)),
        haze: mix(P.coral, P.creamLight, 0.68),
        rim: mix(P.saffron, P.white, 0.45),
        sun: mix(P.saffron, P.coral, 0.25),
        halo: mix(P.saffron, P.creamLight, 0.3),
        sunAt: { x: 0.78, y: 0.8 },
        sunSize: 1.25,
        dark: 0.12,
        ink: P.navy,
        clouds: mix(P.coral, P.creamLight, 0.62),
        cloudShade: mix(P.coral, P.navy, 0.12),
      };
    case 'day':
      return {
        phase,
        top: mix(mix(P.cobalt, P.turquoise, 0.38 - air.cool), P.white, 0.36),
        mid: mix(mix(P.turquoise, P.cobalt, 0.15), P.white, 0.62),
        low: warm(mix(tone, P.creamLight, 0.35)),
        haze: warm(mix(tone, P.creamLight, 0.25)),
        rim: P.white,
        sun: mix(P.saffron, P.white, 0.15),
        halo: mix(P.saffron, P.white, 0.6),
        sunAt: { x: 0.8, y: 0.26 },
        sunSize: 1,
        dark: 0,
        ink: P.navy,
        clouds: P.white,
        cloudShade: mix(P.turquoise, P.creamLight, 0.55),
      };
    case 'dusk':
      return {
        phase,
        top: mix(P.navy, P.turquoise, 0.22),
        mid: mix(P.coral, P.saffron, 0.28),
        low: mix(P.saffron, P.creamLight, 0.25),
        haze: mix(P.coral, P.saffron, 0.5),
        rim: mix(P.saffron, P.creamLight, 0.3),
        sun: mix(P.coral, P.saffron, 0.45),
        halo: mix(P.saffron, P.coral, 0.3),
        sunAt: { x: 0.76, y: 0.84 },
        sunSize: 1.45,
        dark: 0.22,
        ink: P.navy,
        clouds: mix(P.coral, P.saffron, 0.55),
        cloudShade: mix(P.coral, P.navy, 0.35),
      };
    case 'night':
      return {
        phase,
        top: P.navyDeep,
        mid: NIGHT,
        low: mix(NIGHT, P.turquoise, 0.32),
        haze: mix(NIGHT, P.turquoise, 0.24),
        rim: mix(P.creamLight, P.turquoise, 0.25),
        sun: P.creamLight,
        halo: mix(P.creamLight, P.turquoise, 0.4),
        sunAt: { x: 0.8, y: 0.22 },
        sunSize: 0.8,
        dark: 0.58,
        ink: P.creamLight,
        clouds: mix(NIGHT, P.creamLight, 0.22),
        cloudShade: NIGHT,
      };
  }
}

/** Land colour seen through this light: night lays its blue over everything. */
export function litColor(color: string, sky: Sky): string {
  const tinted =
    sky.phase === 'dusk'
      ? mix(color, P.coral, 0.12)
      : sky.phase === 'dawn'
        ? mix(color, P.coral, 0.07)
        : color;
  return mix(tinted, NIGHT, sky.dark);
}
