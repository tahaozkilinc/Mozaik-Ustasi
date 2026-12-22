import type { CityId } from '../../core/meta';
import { cloudSvg } from '../../ui/art/clouds';
import { PALETTE } from '../../ui/theme';

/** Where each cloud rides: height in the sky, size, seconds per crossing, head start. */
const CLOUD_LANES: readonly { top: number; scale: number; seconds: number; offset: number }[] = [
  { top: 30, scale: 2.1, seconds: 96, offset: 0.12 },
  { top: 42, scale: 1.3, seconds: 140, offset: 0.58 },
  { top: 52, scale: 1.7, seconds: 118, offset: 0.36 },
  { top: 22, scale: 1.1, seconds: 170, offset: 0.8 },
];

/** Cities set against mountains rather than rolling hills. */
const PEAKS: ReadonlySet<CityId> = new Set([
  'fez',
  'kyoto',
  'puebla',
  'ephesus',
  'samarkand',
  'jaipur',
]);

/** Two far ridges behind the city, tinted from the page's own sky so they sit in its air. */
function ranges(city: CityId): string {
  const back = PEAKS.has(city)
    ? 'M0 70 L40 38 L66 54 L104 18 L138 50 L170 34 L214 60 L250 24 L290 52 L320 40 V100 H0 Z'
    : 'M0 62 Q40 40 86 50 T170 44 T250 36 T320 50 V100 H0 Z';
  const front = PEAKS.has(city)
    ? 'M0 82 L34 62 L70 76 L112 52 L150 74 L196 58 L236 78 L278 60 L320 74 V100 H0 Z'
    : 'M0 80 Q50 62 110 72 T220 66 T320 74 V100 H0 Z';
  return (
    `<svg class="hero-ranges" viewBox="0 0 320 100" preserveAspectRatio="none" aria-hidden="true">` +
    `<path class="range-back" d="${back}"/>` +
    `<path class="range-front" d="${front}"/>` +
    `</svg>`
  );
}

/**
 * The sky above the home-screen city: a sun with its halo and the city's own clouds
 * drifting across. Plain HTML layers so they can move without redrawing the city.
 */
export function heroSky(city: CityId): string {
  const sunColor = city === 'kyoto' ? PALETTE.coral : PALETTE.saffron;
  const sun =
    `<svg class="hero-sun" viewBox="0 0 100 100" aria-hidden="true">` +
    `<circle cx="50" cy="50" r="48" fill="${sunColor}" opacity="0.08"/>` +
    `<circle cx="50" cy="50" r="34" fill="${sunColor}" opacity="0.14"/>` +
    `<circle cx="50" cy="50" r="20" fill="${sunColor}" opacity="0.9"/>` +
    `</svg>`;
  const clouds = CLOUD_LANES.map(
    ({ top, scale, seconds, offset }) =>
      `<span class="hero-cloud" style="top:${top}%;animation-duration:${seconds}s;` +
      `animation-delay:${(-offset * seconds).toFixed(1)}s">${cloudSvg(city, scale)}</span>`,
  ).join('');
  return `<div class="hero-sky" aria-hidden="true">${sun}${clouds}</div>`;
}

/** The city standing on its land, with the far ridges behind it. */
export function heroLand(city: CityId, scene: string): string {
  return `<div class="hero-land">${ranges(city)}${scene}</div>`;
}
