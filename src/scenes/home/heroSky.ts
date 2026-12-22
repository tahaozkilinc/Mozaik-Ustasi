import type { CityId } from '../../core/meta';
import { cloudSvg } from '../../ui/art/clouds';

/** Where each cloud rides: height in the sky, size, seconds per crossing, head start. */
const CLOUD_LANES: readonly { top: number; scale: number; seconds: number; offset: number }[] = [
  { top: 30, scale: 2.1, seconds: 96, offset: 0.12 },
  { top: 42, scale: 1.3, seconds: 140, offset: 0.58 },
  { top: 52, scale: 1.7, seconds: 118, offset: 0.36 },
  { top: 22, scale: 1.1, seconds: 170, offset: 0.8 },
];

/**
 * The city's own clouds drifting across the painted sky. Plain HTML layers so they can
 * move without repainting the world beneath them.
 */
export function heroSky(city: CityId): string {
  const clouds = CLOUD_LANES.map(
    ({ top, scale, seconds, offset }) =>
      `<span class="hero-cloud" style="top:${top}%;animation-duration:${seconds}s;` +
      `animation-delay:${(-offset * seconds).toFixed(1)}s">${cloudSvg(city, scale)}</span>`,
  ).join('');
  return `<div class="hero-sky" aria-hidden="true">${clouds}</div>`;
}

/** The city standing at the foot of the hero, on the land the world paints. */
export function heroLand(scene: string): string {
  return `<div class="hero-land">${scene}</div>`;
}
