import type { CityId } from '../../core/meta';
import { PALETTE as P } from '../theme';
import { circle, GROUND, path, rect, W } from './cityParts';

/*
 * The finishing pass every city scene gets on top of its flat drawing: masonry on stone,
 * a paper-cut shadow under each built piece, a haze of far hills, a sun with a halo,
 * clouds drawn the way each culture draws them, and a ground the buildings sit on.
 */

/** Ids must be unique in the page: the cities screen shows nine scenes at once. */
let serial = 0;

export interface Finish {
  readonly defs: string;
  /** Behind the backdrop's hills: far range, sun halo, clouds. */
  readonly sky: string;
  /** Over the backdrop, under the pieces: contact shadow, paving, grass. */
  readonly ground: string;
  /** Rewrites a piece's markup (stone fills become masonry). */
  readonly dress: (markup: string) => string;
  /** Filter attribute for a built piece. */
  readonly lift: string;
}

const STONE_FILL = `fill="${P.sand}"`;

type CloudStyle = 'band' | 'kasumi' | 'puff';

const CLOUD_STYLE: Readonly<Record<CityId, CloudStyle>> = {
  troy: 'band',
  ephesus: 'band',
  byzantium: 'band',
  konya: 'band',
  ottoman: 'band',
  fez: 'puff',
  lisbon: 'puff',
  puebla: 'puff',
  kyoto: 'kasumi',
};

const SUN = { x: 272, y: 38 } as const;

/**
 * Iznik "cloud band" (cintemani bulutu): a long ribbon that waves along and curls up at
 * both ends, the way it runs across tiles and kaftans.
 */
function cloudBand(x: number, y: number, s: number): string {
  const ribbon =
    `M${x} ${y} c${6 * s} ${-7 * s} ${12 * s} ${5 * s} ${20 * s} ${-1 * s} ` +
    `s${12 * s} ${-7 * s} ${20 * s} ${-1 * s}`;
  const startCurl = `M${x} ${y} a${4 * s} ${4 * s} 0 1 1 ${-2 * s} ${-7 * s}`;
  const endCurl = `M${x + 40 * s} ${y - 2 * s} a${3.6 * s} ${3.6 * s} 0 1 0 ${1 * s} ${-6.6 * s}`;
  const style = (width: number, color: string, opacity: number): string =>
    `stroke="${color}" stroke-width="${width * s}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"`;
  const parts = [ribbon, startCurl, endCurl];
  // Outline first for every part, then the white body, so the joins stay clean.
  return (
    parts.map((d) => path(d, 'none', style(8, P.creamDeep, 0.7))).join('') +
    parts.map((d) => path(d, 'none', style(5.6, P.white, 1))).join('')
  );
}

/** Kasumi: the long gold mist bars of folding screens. */
function kasumi(x: number, y: number, s: number): string {
  const bar = (dx: number, dy: number, w: number): string =>
    rect(x + dx * s, y + dy * s, w * s, 5 * s, P.saffron, `rx="${2.5 * s}" opacity="0.3"`);
  return bar(0, 0, 46) + bar(10, 6, 52) + bar(-6, 12, 30);
}

function puff(x: number, y: number, s: number): string {
  return path(
    `M${x} ${y} h${30 * s} a${5 * s} ${5 * s} 0 0 0 ${-4 * s} ${-8 * s} ` +
      `a${7 * s} ${7 * s} 0 0 0 ${-12 * s} ${-4 * s} a${6 * s} ${6 * s} 0 0 0 ${-11 * s} ${4 * s} ` +
      `a${4 * s} ${4 * s} 0 0 0 ${-3 * s} ${8 * s} Z`,
    P.white,
    'opacity="0.8"',
  );
}

const CLOUDS: Readonly<Record<CloudStyle, (x: number, y: number, s: number) => string>> = {
  band: cloudBand,
  kasumi,
  puff,
};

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
    // A flat offset shadow, like a paper cut-out lifted off the page.
    `<filter id="${id}-lift" x="-10%" y="-10%" width="125%" height="125%">` +
    `<feFlood flood-color="${P.navy}" flood-opacity="0.2" result="tint"/>` +
    `<feComposite in="tint" in2="SourceAlpha" operator="in" result="shape"/>` +
    `<feOffset in="shape" dx="1.6" dy="1.1" result="shadow"/>` +
    `<feMerge><feMergeNode in="shadow"/><feMergeNode in="SourceGraphic"/></feMerge>` +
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
  const draw = CLOUDS[style];
  // Cloud bands read as ribbons only when they are drawn a little larger.
  const grow = style === 'band' ? 1.25 : 1;
  const clouds = (CLOUD_SPOTS[cityIndex % CLOUD_SPOTS.length] ?? [])
    .map(([x, y, s]) => draw(x, y, s * grow))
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
    sky: far + halo + clouds,
    ground,
    dress: (markup) =>
      markup
        .split(STONE_FILL)
        .join(`fill="url(#${id}-stone)"`)
        .split(`fill="${P.turquoise}" data-water="1"`)
        .join(`fill="url(#${id}-water)"`),
    lift: `filter="url(#${id}-lift)"`,
  };
}
