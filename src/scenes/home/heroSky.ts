import type { CityId } from '../../core/meta';
import { CITY_WALKS } from '../../ui/art/cityLife';
import { cloudSvg } from '../../ui/art/clouds';
import { CITY_TONES } from '../../ui/theme';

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
  return `<div class="hero-sky" aria-hidden="true">${clouds}${FLOCKS.slice(0, 0)}</div>`;
}

const BIRD =
  '<svg viewBox="0 0 12 6" width="13" height="6.5"><path d="M0.8 1.4 Q3.4 -0.4 6 4 Q8.6 -0.4 11.2 1.4" ' +
  'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

/** Two small flocks: height in the sky, which way they fly, seconds per crossing, head start. */
const FLOCKS = [
  {
    top: 15,
    way: 'east',
    seconds: 34,
    start: 0.1,
    birds: [
      [0, 5],
      [15, 0],
      [27, 8],
    ],
  },
  {
    top: 25,
    way: 'west',
    seconds: 47,
    start: 0.55,
    birds: [
      [0, 0],
      [14, 6],
    ],
  },
]
  .map(
    ({ top, way, seconds, start, birds }) =>
      `<span class="hero-flock ${way}" style="top:${top}%;animation-duration:${seconds}s;` +
      `animation-delay:${(-start * seconds).toFixed(1)}s">` +
      birds
        .map(
          ([x, y], i) =>
            `<i class="hero-bird" style="left:${x}px;top:${y}px;` +
            `animation-duration:${(0.42 + i * 0.07).toFixed(2)}s">${BIRD}</i>`,
        )
        .join('') +
      `</span>`,
  )
  .join('');

/** Scene units to the container width the city art fills (it is 320 units wide). */
const cq = (units: number): string => `${((units * 100) / 320).toFixed(2)}`;

/**
 * Someone stepping out of the city's gate for a stroll, now and then. A plain HTML layer
 * over the city, moved only by transform and opacity, so the phone never repaints the
 * drawing beneath it.
 */
export function heroWalker(city: CityId, built: readonly boolean[]): string {
  const walk = CITY_WALKS[city];
  if (!built[walk.piece]) return '';
  const coat = CITY_TONES[city].accent;
  const figure =
    `<svg viewBox="0 0 8 16" aria-hidden="true">` +
    `<circle cx="4" cy="2.4" r="2" fill="#b0704f"/>` +
    `<path d="M1.4 10 L2 5.4 Q4 4.4 6 5.4 L6.6 10 Z" fill="${coat}"/>` +
    `<path d="M3 10 L2.2 15.4 M5 10 L5.8 15.4" stroke="#1f2a4d" stroke-width="1.5" stroke-linecap="round"/>` +
    `</svg>`;
  return (
    `<div class="hero-life" aria-hidden="true">` +
    `<span class="hero-walker" style="left:${((walk.x * 100) / 320).toFixed(2)}%;` +
    `top:${((walk.y * 100) / 190).toFixed(2)}%;--dx:${cq(walk.dx)};--dy:${cq(walk.dy)}">` +
    `<span class="hero-walker-step">${figure}</span></span></div>`
  );
}

/** The city standing at the foot of the hero, on the land the world paints. */
export function heroLand(scene: string, life = ''): string {
  return `<div class="hero-land">${scene}${life}</div>`;
}
