import { CITY_IDS, type CityId } from '../../core/meta';
import { mix, PALETTE as P } from '../theme';
import {
  W,
  H,
  GROUND,
  rect,
  path,
  circle,
  archWindow,
  crenels,
  tower,
  columns,
  dome,
  minaret,
  tree,
  cypress,
  flag,
  birds,
  sailboat,
  house,
  WATER,
} from './cityParts';
import { cityFinish } from './cityFinish';
import { cityLights, LIGHT_DEFS } from './cityLights';
import { SILK_BACKDROPS, SILK_PIECES } from './silkCities';
import { WORLD_BACKDROPS, WORLD_PIECES } from './worldCities';
import { RIVER_BACKDROPS, RIVER_FRONT, RIVER_PIECES } from './riverCities';
import { LATE_BACKDROPS, LATE_PIECES } from './lateCities';

/**
 * Cities as flat vector scenes. Each city has twelve pieces, one per completed
 * mosaic; a locked piece is the same drawing shown as a pale silhouette (CSS).
 * The last four sit in the foreground, sky or water, so they never cover earlier ones.
 */
const PIECES: Record<CityId, readonly string[]> = {
  ...WORLD_PIECES,
  ...SILK_PIECES,
  ...RIVER_PIECES,
  ...LATE_PIECES,
  troy: [
    path(
      `M18 ${GROUND} L28 122 H292 L302 ${GROUND} Z`,
      P.sand,
      `stroke="${P.sandDark}" stroke-width="1.2"`,
    ) +
      Array.from({ length: 13 }, (_, i) =>
        rect(36 + i * 20, 130 + (i % 2) * 10, 14, 1.2, P.sandDark),
      ).join(''),
    rect(140, 106, 40, 52, P.sand, `stroke="${P.sandDark}" stroke-width="1.2"`) +
      crenels(140, 106, 40, 5, P.sand) +
      archWindow(150, 124, 20, 34),
    tower(52, 92, 26, 66),
    tower(242, 92, 26, 66),
    path('M118 82 L160 58 L202 82 Z', P.coral) +
      rect(124, 82, 72, 22, P.creamLight, `stroke="${P.sandDark}" stroke-width="1"`) +
      columns(132, 6, 11, 86, 16, 4),
    house(92, 96, 18, 16, P.saffron) +
      house(210, 98, 18, 14, P.coral) +
      house(84, 112, 14, 10, P.coral),
    // The wooden horse, left on the plain outside the walls and facing the gate.
    `<g transform="translate(508 36) scale(-1 1)">` +
      path('M236 136 H286 V140 H236 Z', P.sandDark) +
      circle(244, 146, 5, P.navy) +
      circle(278, 146, 5, P.navy) +
      path(
        'M244 136 V118 Q244 108 256 108 H272 L276 94 Q277 88 284 89 L290 92 L286 100 L280 102 L280 136 Z',
        P.saffron,
        `stroke="${P.sandDark}" stroke-width="1"`,
      ) +
      rect(248, 118, 4, 18, P.sandDark) +
      rect(270, 118, 4, 18, P.sandDark) +
      `</g>`,
    flag(60, 92, P.coral) +
      flag(250, 92, P.turquoise) +
      tree(30, 140, 8) +
      tree(110, 146, 7) +
      tree(206, 146, 7),
    tree(14, 168, 7) + tree(34, 176, 6),
    rect(118, 168, 40, 7, P.sandDark) +
      circle(126, 179, 5, P.navy) +
      circle(150, 179, 5, P.navy) +
      [124, 134, 144]
        .map((x, i) =>
          path(
            `M${x} 168 q-4 -6 0 -13 h5 q4 7 0 13 Z`,
            i === 1 ? P.saffron : P.coral,
            `stroke="${P.sandDark}" stroke-width="0.8"`,
          ),
        )
        .join(''),
    // A signal fire on its stone stand before the walls.
    rect(8, 136, 6, 22, P.sand, `stroke="${P.sandDark}" stroke-width="1"`) +
      rect(4, 132, 14, 4, P.creamDeep, `stroke="${P.sandDark}" stroke-width="0.8"`) +
      path('M11 131 Q5 124 10 116 Q11 122 14 120 Q17 126 11 131 Z', P.coral) +
      path('M11 130 Q8 126 11 122 Q13 126 11 130 Z', P.saffron),
    birds([
      [70, 42],
      [84, 36],
      [96, 46],
    ]),
  ],
  ephesus: [
    columns(20, 14, 21, 138, 18, 4) + rect(16, 135, 290, 3, P.creamDeep),
    path(
      `M24 ${GROUND - 20} A56 52 0 0 1 136 ${GROUND - 20} Z`,
      P.sand,
      `stroke="${P.sandDark}" stroke-width="1.2"`,
    ) +
      [10, 20, 30]
        .map((d) =>
          path(
            `M${24 + d} ${GROUND - 20} A${56 - d} ${52 - d} 0 0 1 ${136 - d} ${GROUND - 20}`,
            'none',
            `stroke="${P.sandDark}" stroke-width="1.2"`,
          ),
        )
        .join(''),
    rect(150, 74, 64, 60, P.creamLight, `stroke="${P.sandDark}" stroke-width="1.2"`) +
      path('M146 74 L182 56 L218 74 Z', P.coral) +
      columns(156, 6, 11, 80, 20, 4) +
      columns(156, 6, 11, 108, 22, 4),
    rect(238, 70, 62, 5, P.creamDeep) + columns(242, 5, 13, 76, 58, 5),
    path(
      'M140 158 V124 A14 14 0 0 1 168 124 V158 H162 V126 A8 8 0 0 0 146 126 V158 Z',
      P.creamLight,
      `stroke="${P.sandDark}" stroke-width="1"`,
    ),
    rect(228, 146, 24, 12, P.creamLight, `stroke="${P.sandDark}" stroke-width="1"`) +
      path('M230 146 Q240 134 250 146', P.turquoise),
    rect(118, 120, 10, 26, P.creamDeep) +
      path(
        'M123 98 Q130 104 126 120 H120 Q116 104 123 98 Z',
        P.white,
        `stroke="${P.sandDark}" stroke-width="1"`,
      ) +
      path('M126 104 L138 98 L130 108 Z', P.saffron),
    cypress(14, 150, 40) + cypress(222, 158, 30) + cypress(306, 152, 36),
    rect(22, 172, 38, 8, P.creamLight, `stroke="${P.sandDark}" stroke-width="1"`) +
      rect(38, 160, 6, 12, P.creamDeep) +
      path(
        'M41 160 Q32 158 28 170 M41 160 Q50 158 54 170',
        'none',
        `stroke="${P.turquoise}" stroke-width="1.5"`,
      ) +
      rect(24, 174, 34, 3, P.turquoise),
    rect(140, 176, 44, 8, P.sandDark) +
      rect(142, 164, 2, 12, P.navy) +
      rect(180, 164, 2, 12, P.navy) +
      Array.from({ length: 4 }, (_, i) =>
        rect(138 + i * 12, 160, 12, 5, i % 2 === 0 ? P.coral : P.creamLight),
      ).join('') +
      [150, 158, 166, 174]
        .map((x, i) => circle(x, 173, 3, i % 2 === 0 ? P.saffron : P.green))
        .join(''),
    rect(282, 174, 16, 10, P.creamDeep, `stroke="${P.sandDark}" stroke-width="1"`) +
      path(
        'M286 174 V160 Q286 154 290 154 Q294 154 294 160 V174 Z',
        P.white,
        `stroke="${P.sandDark}" stroke-width="1"`,
      ) +
      circle(290, 150, 3.5, P.white, `stroke="${P.sandDark}" stroke-width="1"`),
    birds([
      [50, 44],
      [64, 38],
      [78, 48],
    ]),
  ],
  byzantium: [
    rect(0, 150, W, 40, P.turquoise, WATER) +
      rect(10, 128, 300, 22, P.sand, `stroke="${P.sandDark}" stroke-width="1.2"`) +
      crenels(10, 128, 300, 24, P.sand),
    Array.from({ length: 6 }, (_, i) =>
      path(
        `M${30 + i * 18} 128 V104 H${48 + i * 18} V128 H${44 + i * 18} V116 A5 5 0 0 0 ${34 + i * 18} 116 V128 Z`,
        P.sand,
        `stroke="${P.sandDark}" stroke-width="1"`,
      ),
    ).join(''),
    rect(150, 90, 76, 38, P.coral, 'opacity="0.9"') +
      dome(188, 90, 28, P.cobalt) +
      dome(160, 98, 12, P.cobalt, false) +
      dome(216, 98, 12, P.cobalt, false) +
      [158, 172, 186, 200, 214].map((x) => archWindow(x, 104, 6, 14)).join(''),
    rect(236, 116, 64, 12, P.creamDeep, `stroke="${P.sandDark}" stroke-width="1"`) +
      path('M266 116 L268 76 L270 116 Z', P.coral) +
      rect(262, 116, 12, 4, P.sandDark),
    rect(134, 70, 8, 58, P.white, `stroke="${P.sandDark}" stroke-width="1"`) +
      rect(131, 66, 14, 5, P.creamDeep) +
      circle(138, 62, 4, P.saffron),
    rect(28, 82, 52, 22, P.creamLight, `stroke="${P.sandDark}" stroke-width="1"`) +
      path('M24 82 H84 L76 74 H32 Z', P.coral) +
      [36, 48, 60, 70].map((x) => archWindow(x, 88, 6, 12)).join(''),
    path('M40 160 H90 L84 170 H46 Z', P.sandDark) +
      rect(64, 140, 2, 20, P.navy) +
      path('M66 142 L82 156 H66 Z', P.creamLight) +
      path('M220 164 H262 L256 173 H226 Z', P.sandDark) +
      rect(240, 146, 2, 18, P.navy) +
      path('M242 148 L256 160 H242 Z', P.creamLight),
    cypress(14, 128, 34) + cypress(300, 128, 34) + flag(150, 128, P.saffron),
    birds([
      [40, 46],
      [56, 38],
      [70, 50],
    ]),
    path('M118 170 H198 L190 180 H126 Z', P.navy) +
      Array.from({ length: 6 }, (_, i) =>
        path(`M${132 + i * 10} 176 l-4 9`, 'none', `stroke="${P.sandDark}" stroke-width="1.2"`),
      ).join('') +
      rect(157, 140, 2, 30, P.sandDark) +
      path('M146 144 H170 L166 164 H150 Z', P.coral),
    rect(272, 152, 48, 4, P.sandDark) +
      [278, 294, 310].map((x) => rect(x, 156, 3, 16, P.sandDark)).join(''),
    path('M6 178 H36 L32 184 H10 Z', P.sandDark) + rect(20, 170, 1.5, 8, P.navy),
  ],
  konya: [
    rect(8, 122, 304, 36, P.sand, `stroke="${P.sandDark}" stroke-width="1.2"`) +
      crenels(8, 122, 304, 22, P.sand) +
      tower(8, 108, 22, 50) +
      tower(290, 108, 22, 50),
    rect(118, 76, 64, 82, P.creamLight, `stroke="${P.sandDark}" stroke-width="1.2"`) +
      path('M132 158 V104 Q150 82 168 104 V158 Z', P.turquoise) +
      path('M138 158 V108 Q150 92 162 108 V158 Z', P.navy) +
      rect(118, 76, 64, 6, P.cobalt) +
      Array.from({ length: 8 }, (_, i) => circle(124 + i * 7.5, 79, 1.5, P.saffron)).join(''),
    rect(196, 98, 52, 40, P.creamLight, `stroke="${P.sandDark}" stroke-width="1"`) +
      dome(222, 98, 20, P.turquoise) +
      archWindow(216, 116, 12, 22),
    minaret(256, 138, 80, P.coral, P.turquoise),
    rect(36, 100, 70, 22, P.creamLight, `stroke="${P.sandDark}" stroke-width="1"`) +
      dome(70, 100, 12, P.turquoise, false) +
      [44, 56, 82, 94].map((x) => archWindow(x, 106, 6, 12)).join(''),
    // A whirling dervish, arms raised and white skirt flaring.
    path(
      'M192 186 L186 184 Q188 176 191 168 H197 Q200 176 202 184 Z',
      P.white,
      `stroke="${P.sandDark}" stroke-width="0.8"`,
    ) +
      rect(191.5, 161, 5, 8, P.white, `stroke="${P.sandDark}" stroke-width="0.6"`) +
      path(
        'M192 163 L184 156 M196 163 L203 155',
        'none',
        `stroke="${P.white}" stroke-width="1.8" stroke-linecap="round"`,
      ) +
      circle(194, 158, 2.2, P.creamDeep) +
      rect(192.6, 149, 2.8, 7, mix(P.sandDark, P.coral, 0.25)),
    cypress(112, 122, 22) + tree(104, 140, 7) + tree(276, 112, 7) + cypress(190, 136, 26),
    [40, 72]
      .map((x) =>
        path(
          `M${x} 168 q4 -14 12 -12 q4 -8 8 0 q6 -2 6 6 v8 h-3 v-6 h-14 v6 h-3 Z`,
          P.saffron,
          `stroke="${P.sandDark}" stroke-width="0.8"`,
        ),
      )
      .join(''),
    [8, 20, 30]
      .map(
        (x, i) =>
          circle(x, 178 - (i % 2) * 3, 6, P.green) +
          circle(x - 2, 176 - (i % 2) * 3, 1.8, P.coral) +
          circle(x + 2.5, 179 - (i % 2) * 3, 1.6, P.coral),
      )
      .join(''),
    rect(214, 176, 44, 8, P.creamLight, `stroke="${P.sandDark}" stroke-width="1"`) +
      [218, 234, 250].map((x) => rect(x, 162, 3, 14, P.creamDeep)).join('') +
      rect(214, 158, 44, 4, P.creamDeep) +
      dome(236, 158, 12, P.turquoise) +
      rect(218, 178, 36, 2.5, P.turquoise),
    (
      [
        [150, 44],
        [176, 54],
      ] as const
    )
      .map(
        ([x, y]) =>
          path(
            `M${x - 10} ${y} Q${x - 4} ${y - 6} ${x} ${y} Q${x + 4} ${y - 6} ${x + 10} ${y}`,
            P.white,
            `stroke="${P.sandDark}" stroke-width="0.8"`,
          ) +
          path(
            `M${x - 10} ${y} l-2 2 M${x + 10} ${y} l2 2`,
            'none',
            `stroke="${P.navy}" stroke-width="1.5"`,
          ) +
          path(`M${x} ${y} l7 1.5`, 'none', `stroke="${P.coral}" stroke-width="1"`),
      )
      .join(''),
    path(
      'M104 168 q4 -14 12 -12 q4 -8 8 0 q6 -2 6 6 v8 h-3 v-6 h-14 v6 h-3 Z',
      P.saffron,
      `stroke="${P.sandDark}" stroke-width="0.8"`,
    ) +
      rect(110, 152, 8, 6, P.coral) +
      rect(110, 154, 8, 1.5, P.cobalt),
  ],
  ottoman: [
    rect(0, 148, W, 42, P.turquoise, WATER) +
      path(
        'M0 150 Q80 144 160 150 T320 150',
        'none',
        `stroke="${P.white}" stroke-width="1.5" opacity="0.6"`,
      ),
    rect(14, 96, 44, 52, P.sand, `stroke="${P.sandDark}" stroke-width="1.2"`) +
      crenels(14, 96, 44, 5, P.sand) +
      archWindow(26, 112, 20, 36),
    rect(128, 92, 70, 44, P.creamLight, `stroke="${P.sandDark}" stroke-width="1.2"`) +
      dome(163, 92, 26, P.green) +
      minaret(206, 136, 86, P.creamLight, P.green) +
      [138, 156, 174].map((x) => archWindow(x, 108, 8, 16, P.cobalt)).join(''),
    [74, 100]
      .map(
        (x) =>
          path(
            `M${x} 136 Q${x} 112 ${x + 10} 110 Q${x + 20} 112 ${x + 20} 136 Z`,
            P.coral,
            `stroke="${P.sandDark}" stroke-width="1"`,
          ) + archWindow(x + 6, 124, 8, 12),
      )
      .join('') +
      circle(88, 98, 5, P.creamDeep, 'opacity="0.8"') +
      circle(96, 88, 6, P.creamDeep, 'opacity="0.6"') +
      circle(106, 78, 7, P.creamDeep, 'opacity="0.45"'),
    rect(226, 112, 60, 24, P.creamLight, `stroke="${P.sandDark}" stroke-width="1"`) +
      dome(240, 112, 8, P.cobalt, false) +
      dome(256, 112, 8, P.cobalt, false) +
      dome(272, 112, 8, P.cobalt, false),
    rect(64, 136, 150, 12, P.creamDeep, `stroke="${P.sandDark}" stroke-width="1"`) +
      Array.from({ length: 6 }, (_, i) =>
        path(`M${66 + i * 25} 136 h22 l-3 -6 h-16 Z`, i % 2 === 0 ? P.coral : P.cobalt),
      ).join(''),
    rect(296, 104, 5, 44, P.sandDark) +
      circle(298, 92, 18, P.green) +
      circle(286, 104, 10, P.green) +
      circle(310, 102, 9, P.green),
    rect(228, 138, 54, 10, P.sandDark) +
      [P.cobalt, P.turquoise, P.coral, P.saffron, P.green, P.cobalt]
        .map((c, i) => rect(232 + i * 8, 140, 6, 6, c))
        .join(''),
    path('M30 168 Q32 176 44 177 H78 Q90 176 92 166 Q80 170 60 170 Q42 170 30 168 Z', P.coral) +
      path('M30 168 Q28 162 33 160', 'none', `stroke="${P.coral}" stroke-width="2"`) +
      circle(62, 160, 3, P.navy) +
      rect(60, 163, 4, 7, P.navy) +
      path('M50 162 L74 174', 'none', `stroke="${P.sandDark}" stroke-width="1.5"`),
    birds([
      [128, 44],
      [142, 36],
      [156, 48],
    ]),
    sailboat(204, 172, 44, P.creamLight) +
      path(
        'M248 172 Q258 176 262 186',
        'none',
        `stroke="${P.sandDark}" stroke-width="1" stroke-dasharray="2 2"`,
      ),
    [6, 12, 18, 24]
      .map((x, i) =>
        path(
          `M${x} 190 Q${x + 1} ${180 - i * 2} ${x + 3} ${170 + (i % 2) * 4}`,
          'none',
          `stroke="${P.green}" stroke-width="1.6"`,
        ),
      )
      .join(''),
  ],
};

function backdrop(city: CityId): string {
  if (city in WORLD_BACKDROPS) return WORLD_BACKDROPS[city as keyof typeof WORLD_BACKDROPS];
  if (city in SILK_BACKDROPS) return SILK_BACKDROPS[city as keyof typeof SILK_BACKDROPS];
  if (city in RIVER_BACKDROPS) return RIVER_BACKDROPS[city as keyof typeof RIVER_BACKDROPS];
  if (city in LATE_BACKDROPS) return LATE_BACKDROPS[city as keyof typeof LATE_BACKDROPS];
  const hills =
    city === 'byzantium' || city === 'ottoman'
      ? path(`M0 132 Q70 112 150 126 T320 118 V150 H0 Z`, P.creamDeep)
      : path(`M0 120 Q60 92 130 112 T250 98 T320 110 V${GROUND} H0 Z`, P.creamDeep);
  return hills + rect(0, GROUND, W, H - GROUND, P.sand, 'opacity="0.55"');
}

export interface CityArtOptions {
  /** Piece that has just been built and plays its entrance. */
  readonly fresh?: number;
  /** Paint the sky box; off where the scene sits on a coloured page. */
  readonly sky?: boolean;
  /** Draw sun and clouds; off where the page animates its own sky. */
  readonly celestial?: boolean;
  /**
   * How unbuilt pieces show: 'ghost' as pale silhouettes of the whole plan (a preview),
   * 'next' only the one to be built next, so a city in progress never looks unfinished.
   */
  readonly locked?: 'ghost' | 'next';
  /**
   * Draw the city's own hills and ground; off where the page paints a whole landscape
   * behind it (the home screen). Rivers the pieces float on stay either way.
   */
  readonly backdrop?: boolean;
  /**
   * Pieces whose foundation is laid (their first of two mosaics is done). An unfinished
   * piece that is started shows its lower half built, rising out of its own silhouette.
   */
  readonly started?: readonly boolean[];
}

/** The city as an SVG string. */
export function cityArt(
  city: CityId,
  unlocked: readonly boolean[],
  options: CityArtOptions = {},
): string {
  const {
    fresh = -1,
    sky = true,
    celestial = true,
    locked = 'ghost',
    backdrop: hills = true,
    started = [],
  } = options;
  const finish = cityFinish(city, CITY_IDS.indexOf(city), city === 'kyoto' ? P.coral : P.saffron);
  const nextIndex = unlocked.findIndex((built) => !built);
  // Unbuilt pieces are pale silhouettes (CSS) drawn behind everything built, so a ghost
  // never smudges a finished building; built pieces keep their order and get the finish.
  const ghosts = PIECES[city]
    .map((markup, index) => {
      if (unlocked[index]) return '';
      if (locked === 'next' && index !== nextIndex) return '';
      return `<g class="piece ${locked === 'next' ? 'next' : 'locked'}" ${finish.plan}>${markup}</g>`;
    })
    .join('');
  const halfClip = `half-${city}`;
  const built = PIECES[city]
    .map((markup, index) => {
      if (!unlocked[index]) {
        if (!started[index]) return '';
        // Foundation laid: the lower half stands, the rest is still the pale plan.
        return `<g class="piece half" clip-path="url(#${halfClip})"><g ${finish.lift}>${finish.dress(markup)}</g></g>`;
      }
      const state = index === fresh ? 'fresh' : 'open';
      return `<g class="piece ${state}" ${finish.lift}>${finish.dress(markup)}</g>`;
    })
    .join('');
  return (
    `<svg class="city-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img">` +
    finish.defs +
    `<defs><clipPath id="${halfClip}" clipPathUnits="objectBoundingBox"><rect x="-0.1" y="0.5" width="1.2" height="0.6"/></clipPath></defs>` +
    (sky ? rect(0, 0, W, H, P.creamLight) : '') +
    (hills ? finish.sky : '') +
    (celestial ? finish.celestial : '') +
    (hills ? backdrop(city) : (RIVER_FRONT[city as keyof typeof RIVER_FRONT] ?? '')) +
    finish.ground +
    ghosts +
    built +
    // Lamplight after dark (shown by CSS only at dusk and night).
    LIGHT_DEFS +
    cityLights(PIECES[city].filter((_, index) => unlocked[index])) +
    `</svg>`
  );
}
