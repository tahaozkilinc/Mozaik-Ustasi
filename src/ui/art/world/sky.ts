import type { CityId } from '../../../core/meta';
import { CITY_TONES, mix, PALETTE as P } from '../../theme';

/** The light the world is painted in. It follows the player's clock unless they turn that off. */
export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';
export const SKY_PHASES: readonly SkyPhase[] = ['dawn', 'day', 'dusk', 'night'];

const RAD = Math.PI / 180;

/**
 * The sun is placed for 40 degrees north (the latitude of Istanbul, Madrid and Beijing),
 * with solar noon at 12:50 on the clock, an hour later while daylight saving is on.
 * Close enough that the sun rises and sets on the player's screen about when it does
 * outside their window, from Lisbon to Ankara.
 */
export const SUN_LATITUDE = 40;
const SOLAR_NOON = 12 + 50 / 60;

/** Whether the clock is on summer time: its offset is smaller than the year's largest. */
function daylightSaving(date: Date): boolean {
  const year = date.getFullYear();
  const standard = Math.max(
    new Date(year, 0, 1).getTimezoneOffset(),
    new Date(year, 6, 1).getTimezoneOffset(),
  );
  return date.getTimezoneOffset() < standard;
}

export interface SunPosition {
  /** Degrees above the horizon; negative once it has set. */
  readonly elevation: number;
  /** Degrees from noon: negative in the morning, positive in the afternoon. */
  readonly hourAngle: number;
  /** Hour angle of sunset on this day; sunrise is its negative. */
  readonly sunsetAngle: number;
  /** Elevation at noon on this day. */
  readonly noonElevation: number;
}

export function sunPosition(date: Date): SunPosition {
  const yearStart = new Date(date.getFullYear(), 0, 0).getTime();
  const day = (date.getTime() - yearStart) / 86_400_000;
  const declination = -23.44 * Math.cos(((2 * Math.PI) / 365) * (day + 10));
  const lat = SUN_LATITUDE * RAD;
  const dec = declination * RAD;
  const noon = SOLAR_NOON + (daylightSaving(date) ? 1 : 0);
  const hours = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  const hourAngle = (hours - noon) * 15;
  const sinElevation =
    Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle * RAD);
  const cosSunset = Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(dec)));
  return {
    elevation: Math.asin(sinElevation) / RAD,
    hourAngle: ((hourAngle + 540) % 360) - 180,
    sunsetAngle: Math.acos(cosSunset) / RAD,
    noonElevation: 90 - SUN_LATITUDE + declination,
  };
}

function phaseOf(sun: SunPosition): SkyPhase {
  if (sun.elevation < -8) return 'night';
  if (sun.elevation < 6) return sun.hourAngle < 0 ? 'dawn' : 'dusk';
  return 'day';
}

/** The phase of the sky at this moment, from where the sun stands. */
export function skyPhase(date: Date): SkyPhase {
  return phaseOf(sunPosition(date));
}

/** Age of the moon in its 29.53-day cycle, 0 new, 0.5 full. */
export function moonAge(date: Date): number {
  const newMoon = Date.UTC(2000, 0, 6, 18, 14);
  const cycle = 29.530588;
  const days = (date.getTime() - newMoon) / 86_400_000;
  return (((days / cycle) % 1) + 1) % 1;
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
  /** The moon is up instead of the sun. */
  readonly moon: boolean;
  /** Its age in the cycle (0 new, 0.5 full); absent draws a pleasant crescent. */
  readonly moonAge?: number;
  /** How strongly long rays fan out from a low sun, 0..1. */
  readonly rays: number;
  /** How many stars show, 0..1. */
  readonly starlight: number;
  /** Warm coral laid over the land by a low sun. */
  readonly tint: number;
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
  ravenna: { warm: 0.04, cool: 0.06 },
  granada: { warm: 0.14, cool: 0 },
  yogyakarta: { warm: 0.1, cool: 0.04 },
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
        moon: false,
        rays: 1,
        starlight: 0.25,
        tint: 0.07,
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
        moon: false,
        rays: 0,
        starlight: 0,
        tint: 0,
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
        moon: false,
        rays: 1,
        starlight: 0,
        tint: 0.12,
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
        moon: true,
        rays: 0,
        starlight: 1,
        tint: 0,
      };
  }
}

/** Land colour seen through this light: a low sun warms it, night lays its blue over it. */
export function litColor(color: string, sky: Sky): string {
  return mix(sky.tint > 0 ? mix(color, P.coral, sky.tint) : color, NIGHT, sky.dark);
}

function blend(a: Sky, b: Sky, t: number): Sky {
  const c = (x: string, y: string): string => mix(x, y, t);
  const n = (x: number, y: number): number => x + (y - x) * t;
  const near = t < 0.5 ? a : b;
  return {
    ...near,
    top: c(a.top, b.top),
    mid: c(a.mid, b.mid),
    low: c(a.low, b.low),
    haze: c(a.haze, b.haze),
    rim: c(a.rim, b.rim),
    sun: c(a.sun, b.sun),
    halo: c(a.halo, b.halo),
    clouds: c(a.clouds, b.clouds),
    cloudShade: c(a.cloudShade, b.cloudShade),
    dark: n(a.dark, b.dark),
    rays: n(a.rays, b.rays),
    starlight: n(a.starlight, b.starlight),
    tint: n(a.tint, b.tint),
  };
}

/**
 * The sky at a given moment: colours blend smoothly from night through dawn to day and
 * back through sunset, the sun climbs from the left of the sky to noon and sets on the
 * right, and after dark the moon crosses in its real phase.
 */
export function skyAt(city: CityId, date: Date): Sky {
  const sun = sunPosition(date);
  const e = sun.elevation;
  const night = skyFor(city, 'night');
  const day = skyFor(city, 'day');
  const low = skyFor(city, sun.hourAngle < 0 ? 'dawn' : 'dusk');
  let sky: Sky;
  if (e <= -12) sky = night;
  else if (e < -4) sky = blend(night, low, (e + 12) / 8);
  else if (e < 5) sky = low;
  else if (e < 16) sky = blend(low, day, (e - 5) / 11);
  else sky = day;

  const phase = phaseOf(sun);
  if (e > -2) {
    // The sun: from the left at sunrise to the right at sunset, high at noon.
    const x = Math.max(0.04, Math.min(0.96, 0.5 + 0.42 * (sun.hourAngle / sun.sunsetAngle)));
    const height = Math.max(0, e) / Math.max(10, sun.noonElevation);
    const y = e >= 0 ? 0.9 - 0.7 * height : 0.9 - e * 0.03;
    const size = 1 + 0.45 * Math.max(0, Math.min(1, 1 - e / 12));
    return { ...sky, phase, moon: false, sunAt: { x, y }, sunSize: size };
  }
  // The moon crosses the night from left to right.
  const sinceSunset = (((sun.hourAngle - sun.sunsetAngle) % 360) + 360) % 360;
  const nightLength = Math.max(1, 360 - 2 * sun.sunsetAngle);
  const t = Math.max(0, Math.min(1, sinceSunset / nightLength));
  return {
    ...sky,
    phase,
    moon: true,
    moonAge: moonAge(date),
    rays: 0,
    sun: night.sun,
    halo: night.halo,
    sunAt: { x: 0.12 + 0.76 * t, y: 0.64 - 0.42 * Math.sin(Math.PI * t) },
    sunSize: 0.8,
  };
}
