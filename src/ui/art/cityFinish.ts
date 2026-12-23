import type { CityId } from '../../core/meta';
import { PALETTE as P } from '../theme';
import { circle, GROUND, path, rect, W } from './cityParts';
import { cloud, CLOUD_STYLE } from './clouds';

/*
 * The finishing pass every city scene gets on top of its flat drawing: masonry on stone,
 * a paper-cut shadow under each built piece, a haze of far hills, a sun with a halo,
 * clouds drawn the way each culture draws them, and a ground the buildings sit on.
 */

/** Ids must be unique in the page: the cities screen shows every scene at once. */
let serial = 0;

export interface Finish {
  readonly defs: string;
  /** Behind the backdrop's hills: far range. */
  readonly sky: string;
  /** Sun, halo and clouds; left out where the page draws its own sky. */
  readonly celestial: string;
  /** Over the backdrop, under the pieces: contact shadow, paving, grass. */
  readonly ground: string;
  /** Rewrites a piece's markup (stone fills become masonry). */
  readonly dress: (markup: string) => string;
  /** Filter attribute for a built piece. */
  readonly lift: string;
  /** Filter attribute for a piece still to be built. */
  readonly plan: string;
}

const STONE_FILL = `fill="${P.sand}"`;

const SUN = { x: 272, y: 38 } as const;

/** Cloud spots by city index, kept clear of the sun. */
const CLOUD_SPOTS: readonly (readonly [number, number, number])[][] = [
  [
    [22, 30, 0.9],
    [150, 22, 0.75],
    [206, 52, 0.6],
  ],
  [
    [60, 22, 0.8],
    [176, 40, 0.7],
  ],
  [
    [14, 44, 0.7],
    [104, 20, 0.85],
    [196, 30, 0.65],
  ],
];

export function cityFinish(city: CityId, cityIndex: number, sunColor: string): Finish {
  const id = `ca${++serial}`;
  const defs =
    `<defs>` +
    `<pattern id="${id}-stone" width="10" height="7" patternUnits="userSpaceOnUse">` +
    rect(0, 0, 10, 7, P.sand) +
    path(
      'M0 0.25 H10 M0 3.75 H10 M0.25 0 V3.5 M5.25 3.5 V7',
      'none',
      `stroke="${P.sandDark}" stroke-width="0.55" stroke-opacity="0.5"`,
    ) +
    circle(7.6, 1.8, 0.5, P.sandDark, 'opacity="0.35"') +
    circle(2.4, 5.4, 0.45, P.sandDark, 'opacity="0.3"') +
    `</pattern>` +
    `<pattern id="${id}-water" width="24" height="10" patternUnits="userSpaceOnUse">` +
    rect(0, 0, 24, 10, P.turquoise) +
    path(
      'M2 3 q2.5 -2 5 0 M14 8 q2.5 -2 5 0',
      'none',
      `stroke="${P.white}" stroke-width="0.8" stroke-linecap="round" opacity="0.45"`,
    ) +
    path(
      'M9 6 q2 -1.6 4 0',
      'none',
      `stroke="${P.navy}" stroke-width="0.7" stroke-linecap="round" opacity="0.18"`,
    ) +
    `</pattern>` +
    // Each built piece as a lit volume: the sun (top right) catches its upper right edges,
    // its lower left edges turn into shade, a fine dark line keeps the outline crisp, and
    // it casts a soft offset shadow, like a paper cut-out lifted off the page.
    `<filter id="${id}-lift" x="-12%" y="-12%" width="130%" height="130%" color-interpolation-filters="sRGB">` +
    // Outline: the shape grown a little, in deep navy.
    `<feMorphology in="SourceAlpha" operator="dilate" radius="0.45" result="grown"/>` +
    `<feFlood flood-color="${P.navyDeep}" flood-opacity="0.42"/>` +
    `<feComposite in2="grown" operator="in" result="outline"/>` +
    // Cast shadow.
    `<feGaussianBlur in="SourceAlpha" stdDeviation="0.9" result="soft"/>` +
    `<feOffset in="soft" dx="1.8" dy="1.2" result="cast"/>` +
    `<feFlood flood-color="${P.navyDeep}" flood-opacity="0.24"/>` +
    `<feComposite in2="cast" operator="in" result="shadow"/>` +
    // Rim light: the shape minus itself moved down and left leaves its top right edges.
    `<feOffset in="SourceAlpha" dx="-1.3" dy="1.3" result="downLeft"/>` +
    `<feComposite in="SourceAlpha" in2="downLeft" operator="out" result="rimBand"/>` +
    `<feGaussianBlur in="rimBand" stdDeviation="0.5" result="rimSoft"/>` +
    `<feFlood flood-color="${P.white}" flood-opacity="0.38"/>` +
    `<feComposite in2="rimSoft" operator="in"/>` +
    `<feComposite in2="SourceAlpha" operator="in" result="rim"/>` +
    // Shade: the same on the lower left edges, wider and softer.
    `<feOffset in="SourceAlpha" dx="2.6" dy="-2.2" result="upRight"/>` +
    `<feComposite in="SourceAlpha" in2="upRight" operator="out" result="shadeBand"/>` +
    `<feGaussianBlur in="shadeBand" stdDeviation="1.3" result="shadeSoft"/>` +
    `<feFlood flood-color="${P.navyDeep}" flood-opacity="0.2"/>` +
    `<feComposite in2="shadeSoft" operator="in"/>` +
    `<feComposite in2="SourceAlpha" operator="in" result="shade"/>` +
    `<feMerge><feMergeNode in="shadow"/><feMergeNode in="outline"/><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="rim"/></feMerge>` +
    `</filter>` +
    // A piece still to be built: a chalk outline over a pale wash, like a plan on site.
    `<filter id="${id}-plan" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">` +
    `<feMorphology in="SourceAlpha" operator="dilate" radius="0.6" result="grown"/>` +
    `<feComposite in="grown" in2="SourceAlpha" operator="out" result="edge"/>` +
    `<feFlood flood-color="${P.white}" flood-opacity="0.95"/>` +
    `<feComposite in2="edge" operator="in" result="line"/>` +
    `<feFlood flood-color="${P.creamLight}" flood-opacity="0.38"/>` +
    `<feComposite in2="SourceAlpha" operator="in" result="wash"/>` +
    `<feMerge><feMergeNode in="wash"/><feMergeNode in="line"/></feMerge>` +
    `</filter>` +
    `</defs>`;

  const far = path(
    'M0 112 L22 100 L44 106 L70 90 L96 102 L120 94 L150 104 L178 88 L206 100 L236 92 ' +
      `L262 104 L290 94 L320 102 V${GROUND} H0 Z`,
    P.creamDeep,
    'opacity="0.42"',
  );
  const halo =
    circle(SUN.x, SUN.y, 44, sunColor, 'opacity="0.07"') +
    circle(SUN.x, SUN.y, 30, sunColor, 'opacity="0.12"');
  const style = CLOUD_STYLE[city];
  const clouds = (CLOUD_SPOTS[cityIndex % CLOUD_SPOTS.length] ?? [])
    .map(([x, y, s]) => cloud(style, x, y - 14 * s, s * 0.8))
    .join('');

  const paving = Array.from({ length: 16 }, (_, i) => {
    const x = 4 + i * 20 + (i % 2) * 6;
    const y = GROUND + 9 + (i % 3) * 7;
    return rect(x, y, 9, 2.6, P.sandDark, 'rx="1.3" opacity="0.22"');
  }).join('');
  const grass = [12, 58, 118, 176, 232, 300]
    .map((x, i) =>
      path(
        `M${x} ${GROUND + 4 + (i % 2) * 3} l1.5 -5 l1 4 l1.5 -6 l1 6 l1.5 -4 l0.5 5`,
        'none',
        `stroke="${P.green}" stroke-width="1" stroke-linejoin="round" opacity="0.7"`,
      ),
    )
    .join('');
  const ground =
    rect(0, GROUND, W, 2.4, P.sandDark, 'opacity="0.3"') +
    rect(0, GROUND + 2.4, W, 3, P.sandDark, 'opacity="0.1"') +
    paving +
    grass;

  return {
    defs,
    sky: far,
    celestial: circle(SUN.x, SUN.y, 18, sunColor, 'opacity="0.85"') + halo + clouds,
    ground,
    dress: (markup) =>
      markup
        .split(STONE_FILL)
        .join(`fill="url(#${id}-stone)"`)
        .split(`fill="${P.turquoise}" data-water="1"`)
        .join(`fill="url(#${id}-water)"`),
    lift: `filter="url(#${id}-lift)"`,
    plan: `filter="url(#${id}-plan)"`,
  };
}
