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
  return `<div class="hero-sky" aria-hidden="true">${clouds}${FLOCKS}</div>`;
}

/** A bird's wings in their two positions: up, then down. */
const WINGS_UP = 'M0.8 1.4 Q3.4 -0.4 6 4 Q8.6 -0.4 11.2 1.4';
const WINGS_DOWN = 'M0.8 4.8 Q3.4 2.6 6 3.4 Q8.6 2.6 11.2 4.8';

/**
 * Two small flocks: height in the sky, which way they fly, seconds per crossing, head
 * start, and where each bird sits in the flock. Each flock is one small drawing that only
 * slides across, like the clouds; a bird flaps by switching between its two wing
 * positions, so no layer is ever scaled. (A version that scaled each bird to flap brought
 * down the Android emulator's software graphics.)
 */
const FLOCKS = [
  {
    top: 36,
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
    top: 46,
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
      `<svg viewBox="0 0 40 16" width="40" height="16">` +
      birds
        .map(
          ([x, y], i) =>
            `<g transform="translate(${x} ${y})" style="--flap:${(-i * 0.17).toFixed(2)}s">` +
            `<path class="wings-up" d="${WINGS_UP}"/><path class="wings-down" d="${WINGS_DOWN}"/></g>`,
        )
        .join('') +
      `</svg></span>`,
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
