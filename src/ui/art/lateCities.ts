import { mix, PALETTE as P, TILE_HEX } from '../theme';
import {
  archWindow,
  birds,
  circle,
  crenels,
  cypress,
  GROUND,
  H,
  path,
  rect,
  shade,
  tower,
  W,
} from './cityParts';

/**
 * The three cities where the mosaics turn into landmark silhouettes: Ravenna of the gold
 * mosaics, Granada under the Alhambra, and Yogyakarta between its temples. Twelve pieces
 * each, drawn back to front; the last ones stand in the foreground or the sky.
 */
export type LateCity = 'ravenna' | 'granada' | 'yogyakarta';

const stroke = (width = 1): string => `stroke="${P.sandDark}" stroke-width="${width}"`;
const line = (color: string, width = 1): string =>
  `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"`;

const BRICK = mix(P.coral, P.sandDark, 0.5);
const BRICK_LIGHT = mix(BRICK, P.creamLight, 0.28);
const ROOF = mix(P.coral, P.sandDark, 0.32);
const STONE = mix(P.creamLight, P.sand, 0.55);
const RED_WALL = mix(P.coral, P.sandDark, 0.38);
const RED_LIGHT = mix(RED_WALL, P.creamLight, 0.3);
const ANDESITE = mix(P.sandDark, P.navy, 0.22);
const ANDESITE_LIGHT = mix(ANDESITE, P.creamLight, 0.38);
const WOOD = mix(P.sandDark, P.coral, 0.25);
const JOGLO_ROOF = mix(P.navy, P.sandDark, 0.4);
const LEAF = mix(P.green, P.navy, 0.2);

const GROUND_STRIP = rect(0, GROUND, W, H - GROUND, P.sand, 'opacity="0.55"');

export const LATE_BACKDROPS: Record<LateCity, string> = {
  ravenna: path(`M0 132 Q90 124 170 130 T320 126 V${GROUND} H0 Z`, P.creamDeep) + GROUND_STRIP,
  granada:
    path(
      'M0 110 L40 84 L70 96 L108 66 L140 86 L176 72 L214 90 L252 70 L290 88 L320 80 V150 H0 Z',
      mix(P.creamDeep, P.cobalt, 0.08),
      'opacity="0.85"',
    ) +
    path(
      'M108 66 L116 74 L122 72 L128 80 L140 86 L124 82 Z M252 70 L260 78 L266 76 L272 84 L258 82 Z',
      P.white,
      'opacity="0.85"',
    ) +
    path(`M0 128 Q80 118 160 124 T320 120 V${GROUND} H0 Z`, P.creamDeep) +
    GROUND_STRIP,
  yogyakarta:
    path(
      'M150 132 L214 70 Q220 64 226 70 L290 132 Z',
      mix(P.creamDeep, P.cobalt, 0.12),
      'opacity="0.8"',
    ) +
    path(`M0 130 Q80 122 160 128 T320 124 V${GROUND} H0 Z`, mix(P.creamDeep, P.green, 0.18)) +
    GROUND_STRIP,
};

/** An umbrella pine of the Ravenna pine forest: a bare trunk under a flat crown. */
function umbrellaPine(x: number, base: number, height: number, lean: number): string {
  const top = base - height;
  const crown = height * 0.55;
  return (
    path(
      `M${x} ${base} Q${x + lean * 0.4} ${base - height * 0.5} ${x + lean} ${top}`,
      line(WOOD, 2.4),
    ) +
    path(
      `M${x + lean - crown} ${top + 3} Q${x + lean - crown * 0.7} ${top - 9} ${x + lean} ${top - 9} ` +
        `Q${x + lean + crown * 0.8} ${top - 9} ${x + lean + crown} ${top + 2} Q${x + lean} ${top + 7} ${x + lean - crown} ${top + 3} Z`,
      LEAF,
    ) +
    path(
      `M${x + lean - crown * 0.5} ${top - 5} Q${x + lean} ${top - 10} ${x + lean + crown * 0.5} ${top - 6}`,
      line(mix(LEAF, P.creamLight, 0.25), 1.6),
    )
  );
}

function bicycle(x: number, base: number, frame: string): string {
  const r = 6;
  const y = base - r;
  return (
    circle(x, y, r, 'none', `stroke="${P.navy}" stroke-width="1.2"`) +
    circle(x + 19, y, r, 'none', `stroke="${P.navy}" stroke-width="1.2"`) +
    path(
      `M${x} ${y} L${x + 7} ${y - 9} H${x + 15} L${x + 19} ${y} M${x + 7} ${y - 9} L${x + 9} ${y} L${x} ${y} M${x + 9} ${y} L${x + 15} ${y - 9}`,
      line(frame, 1.4),
    ) +
    path(
      `M${x + 15} ${y - 9} L${x + 14} ${y - 13} H${x + 18} M${x + 5} ${y - 11} H${x + 10}`,
      line(P.navy, 1.2),
    ) +
    rect(x + 16, y - 16, 7, 4, mix(P.saffron, P.sandDark, 0.3), stroke(0.4))
  );
}

function parasol(x: number, base: number, stripe: string): string {
  return (
    rect(x - 0.7, base - 20, 1.4, 20, P.sandDark) +
    path(
      `M${x - 13} ${base - 18} Q${x} ${base - 30} ${x + 13} ${base - 18} Z`,
      stripe,
      stroke(0.5),
    ) +
    path(`M${x - 4} ${base - 18} Q${x} ${base - 29} ${x + 4} ${base - 18} Z`, P.creamLight) +
    rect(x - 7, base - 8, 14, 1.6, P.sandDark) +
    rect(x - 6, base - 6.4, 1.2, 6.4, P.sandDark) +
    rect(x + 5, base - 6.4, 1.2, 6.4, P.sandDark) +
    circle(x - 2, base - 9.5, 1.6, P.creamLight, stroke(0.3))
  );
}

/** A small white dove, facing right unless flipped. */
function dove(x: number, y: number, flip: boolean): string {
  const s = flip ? -1 : 1;
  return path(
    `M${x} ${y} q${3 * s} -4 ${7 * s} -2 l${2 * s} -2 l${1 * s} 2 l${-1 * s} 1 q${-1 * s} 4 ${-6 * s} 4 l${-4 * s} 1 Z`,
    P.white,
    stroke(0.4),
  );
}

/** A Granada house: white walls, a terracotta roof and one dark window. */
function whiteHouse(x: number, y: number, w: number, h: number): string {
  return (
    rect(x, y, w, h, P.creamLight, stroke(0.5)) +
    rect(x - 1, y - 2.6, w + 2, 2.6, mix(P.coral, P.sandDark, 0.28)) +
    rect(x + w * 0.35, y + h * 0.3, 3, 4, P.navy, 'opacity="0.7"') +
    shade(x + 0.3, y + 0.3, w * 0.22, h - 0.6)
  );
}

function orangeTree(x: number, base: number): string {
  return (
    rect(x - 1.2, base - 12, 2.4, 12, WOOD) +
    circle(x, base - 18, 9, P.green) +
    circle(x - 4, base - 21, 4.5, mix(P.green, P.creamLight, 0.15), 'opacity="0.8"') +
    [
      [-4, -16],
      [3, -22],
      [5, -14],
      [-1, -12],
      [0, -24],
    ]
      .map(([dx, dy]) => circle(x + (dx ?? 0), base + (dy ?? 0), 1.4, P.saffron))
      .join('') +
    path(`M${x - 6} ${base} H${x + 6} L${x + 4} ${base + 5} H${x - 4} Z`, P.coral, stroke(0.4))
  );
}

function pomegranate(x: number, y: number): string {
  return (
    circle(x, y, 2.6, P.coral, stroke(0.3)) + path(`M${x - 1} ${y - 2.4} l1 -1.4 l1 1.4 Z`, P.coral)
  );
}

/** A bell stupa of the temple terraces, with its square spire. */
function stupa(cx: number, base: number, r: number, fill: string): string {
  return (
    path(
      `M${cx - r} ${base} Q${cx - r} ${base - r * 1.4} ${cx} ${base - r * 1.5} Q${cx + r} ${base - r * 1.4} ${cx + r} ${base} Z`,
      fill,
      stroke(0.5),
    ) +
    rect(cx - r * 0.18, base - r * 2.2, r * 0.36, r * 0.75, fill, stroke(0.4)) +
    path(
      `M${cx - r} ${base} Q${cx - r} ${base - r * 1.4} ${cx} ${base - r * 1.5} V${base} Z`,
      P.navy,
      'opacity="0.12"',
    )
  );
}

/** A Prambanan temple: a square body under tiers of small towers to a pointed crown. */
function prambanan(cx: number, base: number, s: number): string {
  const tiers = Array.from({ length: 5 }, (_, k) => {
    const w = (26 - k * 4.2) * s;
    const top = base - 28 * s - (k + 1) * 9 * s;
    return (
      rect(cx - w / 2, top, w, 9 * s, k % 2 === 0 ? ANDESITE_LIGHT : ANDESITE, stroke(0.5)) +
      [-0.5, 0.5].map((side) => stupa(cx + side * w, top + 1, 1.8 * s, ANDESITE_LIGHT)).join('')
    );
  }).join('');
  return (
    rect(cx - 17 * s, base - 6 * s, 34 * s, 6 * s, ANDESITE, stroke(0.6)) +
    rect(cx - 14 * s, base - 28 * s, 28 * s, 22 * s, ANDESITE_LIGHT, stroke(0.7)) +
    archWindow(cx - 3.5 * s, base - 22 * s, 7 * s, 16 * s, P.navy) +
    tiers +
    stupa(cx, base - 73 * s, 3 * s, ANDESITE_LIGHT) +
    shade(cx - 14 * s + 0.4, base - 28 * s, 7 * s, 22 * s)
  );
}

function coconutPalm(x: number, base: number, height: number, lean: number): string {
  const tx = x + lean;
  const top = base - height;
  return (
    path(`M${x} ${base} Q${x + lean * 0.2} ${base - height / 2} ${tx} ${top}`, line(WOOD, 2.6)) +
    [-170, -135, -95, -55, -15, 20]
      .map((deg) => {
        const a = (deg * Math.PI) / 180;
        return path(
          `M${tx} ${top} Q${tx + Math.cos(a) * 9} ${top + Math.sin(a) * 9 - 5} ${tx + Math.cos(a) * 16} ${top + Math.sin(a) * 6 + 7}`,
          line(P.green, 2.4),
        );
      })
      .join('') +
    circle(tx + 1, top + 2.5, 1.5, mix(P.green, P.sandDark, 0.5)) +
    circle(tx - 1.5, top + 3, 1.5, mix(P.green, P.sandDark, 0.5))
  );
}

function batikCloth(x: number, top: number, ground: string, ink: string, kind: number): string {
  const w = 18;
  const h = 20;
  const motif =
    kind === 0
      ? // Kawung: four-petal flowers in a grid.
        [0, 1]
          .flatMap((i) => [0, 1, 2].map((k) => [x + 5 + i * 8, top + 4 + k * 6] as const))
          .map(
            ([cx, cy]) =>
              path(
                `M${cx} ${cy - 2.4} L${cx + 2.4} ${cy} L${cx} ${cy + 2.4} L${cx - 2.4} ${cy} Z`,
                ink,
              ) + circle(cx, cy, 0.7, ground),
          )
          .join('')
      : kind === 1
        ? // Parang: slanted bands.
          [0, 1, 2]
            .map((i) =>
              path(`M${x + 2 + i * 5} ${top + h - 1} L${x + 7 + i * 5} ${top + 1}`, line(ink, 1.8)),
            )
            .join('')
        : // Truntum: scattered small stars.
          [
            [5, 5],
            [13, 6],
            [9, 11],
            [4, 16],
            [14, 16],
          ]
            .map(([dx, dy]) => circle(x + (dx ?? 0), top + (dy ?? 0), 1.3, ink))
            .join('');
  return rect(x, top, w, h, ground, stroke(0.4)) + motif;
}

export const LATE_PIECES: Record<LateCity, readonly string[]> = {
  ravenna: [
    // Old town houses in ochre and rose behind the square.
    (
      [
        [0, 30, 30, mix(P.saffron, P.creamLight, 0.5)],
        [30, 34, 24, mix(P.coral, P.creamLight, 0.55)],
        [64, 40, 30, P.creamLight],
        [104, 34, 26, mix(P.saffron, P.creamLight, 0.4)],
        [138, 40, 34, mix(P.coral, P.creamLight, 0.6)],
        [178, 36, 28, mix(P.saffron, P.creamLight, 0.55)],
        [214, 40, 24, P.creamLight],
        [254, 34, 32, mix(P.coral, P.creamLight, 0.5)],
        [288, 32, 26, mix(P.saffron, P.creamLight, 0.45)],
      ] as const
    )
      .map(
        ([x, w, h, color]) =>
          rect(x, GROUND - h, w, h, color, stroke(0.6)) +
          rect(x - 1, GROUND - h - 3, w + 2, 3, ROOF) +
          [0.25, 0.62]
            .map(
              (k) =>
                rect(x + w * k, GROUND - h + 6, 4, 6, P.navy, 'opacity="0.55"') +
                rect(x + w * k - 1.5, GROUND - h + 6, 1.4, 6, P.green, 'opacity="0.8"'),
            )
            .join(''),
      )
      .join(''),
    // The round bell tower, its windows growing from one to three as it rises.
    rect(34, 54, 20, GROUND - 54, BRICK_LIGHT, stroke(0.9)) +
      rect(34.5, 54.5, 6, GROUND - 55, P.navy, 'opacity="0.12"') +
      rect(48, 54.5, 3, GROUND - 55, P.white, 'opacity="0.12"') +
      [72, 92, 112, 132].map((y) => rect(33, y, 22, 1.6, BRICK)).join('') +
      [38.5, 42.5, 46.5].map((x) => archWindow(x, 60, 3, 9)).join('') +
      [40, 45].map((x) => archWindow(x, 78, 3, 9)).join('') +
      archWindow(42.5, 98, 3, 9) +
      archWindow(43, 118, 2, 8) +
      path('M32 54 L44 44 L56 54 Z', ROOF, stroke(0.6)),
    // A long basilica, its clerestory windows above the aisle roof.
    rect(60, 116, 78, 42, BRICK, stroke(0.9)) +
      path('M56 116 L99 100 L142 116 Z', ROOF, stroke(0.7)) +
      Array.from({ length: 7 }, (_, i) => archWindow(66 + i * 10, 120, 4, 9)).join('') +
      rect(56, 133, 86, 3, ROOF) +
      rect(58, 136, 82, 22, BRICK_LIGHT, stroke(0.6)) +
      Array.from({ length: 5 }, (_, i) => archWindow(66 + i * 15, 141, 6, 14)).join('') +
      shade(60.5, 116.5, 10, 41),
    // San Vitale: an octagon of brick stepping up to its drum and low roof.
    rect(178, 122, 64, 36, BRICK, stroke(0.9)) +
      rect(178.5, 122.5, 18, 35, P.navy, 'opacity="0.12"') +
      rect(224, 122.5, 17.5, 35, P.white, 'opacity="0.1"') +
      [196, 224].map((x) => rect(x, 122, 1.2, 36, mix(BRICK, P.sandDark, 0.4))).join('') +
      path('M174 122 L186 114 H234 L246 122 Z', ROOF, stroke(0.6)) +
      rect(190, 94, 40, 20, BRICK_LIGHT, stroke(0.8)) +
      rect(190.5, 94.5, 11, 19, P.navy, 'opacity="0.1"') +
      path('M186 94 L210 82 L234 94 Z', ROOF, stroke(0.6)) +
      [196, 206, 216].map((x) => archWindow(x, 98, 5, 11)).join('') +
      [184, 205, 230].map((x) => archWindow(x, 130, 6, 16)).join(''),
    // Galla Placidia's small cross-shaped tomb, plain brick outside, all gold within.
    rect(155, 118, 12, 14, BRICK_LIGHT, stroke(0.7)) +
      path('M153 118 L161 112 L169 118 Z', ROOF) +
      rect(144, 140, 8, 18, BRICK, stroke(0.6)) +
      rect(170, 140, 8, 18, BRICK, stroke(0.6)) +
      path('M143 140 L152 136 V140 Z M179 140 L170 136 V140 Z', ROOF) +
      rect(152, 134, 18, 24, BRICK, stroke(0.7)) +
      path('M150 134 L161 126 L172 134 Z', ROOF, stroke(0.5)) +
      archWindow(158, 144, 6, 14, P.navy) +
      path('M161 129 v3', line(P.saffron, 1)),
    // Theodoric's round tomb, roofed with a single great stone.
    rect(256, 128, 44, 30, STONE, stroke(0.9)) +
      Array.from({ length: 5 }, (_, i) =>
        archWindow(259 + i * 8.4, 134, 6, 20, mix(P.navy, STONE, 0.55)),
      ).join('') +
      rect(254, 126, 48, 3, mix(STONE, P.sandDark, 0.25)) +
      rect(262, 112, 32, 14, STONE, stroke(0.8)) +
      Array.from({ length: 6 }, (_, i) =>
        rect(264.5 + i * 5, 116, 2.4, 6, P.navy, 'opacity="0.35"'),
      ).join('') +
      path('M258 112 Q278 96 298 112 Z', mix(STONE, P.sandDark, 0.18), stroke(0.7)) +
      Array.from({ length: 6 }, (_, i) =>
        rect(261 + i * 6.4, 108.5, 2.4, 3.2, mix(STONE, P.sandDark, 0.35)),
      ).join('') +
      shade(256.5, 128.5, 10, 29),
    // Umbrella pines of the pine forest and a cypress by the tower.
    umbrellaPine(14, GROUND, 40, 4) + umbrellaPine(306, GROUND, 44, -3) + cypress(26, GROUND, 30),
    // A café in the square, under striped parasols.
    parasol(48, 184, P.coral) + parasol(86, 186, P.cobalt),
    // A mosaic maker's bench with a panel half laid in gold and blue stones.
    rect(198, 174, 44, 3, WOOD) +
      rect(202, 177, 2, 10, WOOD) +
      rect(236, 177, 2, 10, WOOD) +
      rect(204, 161, 32, 13, mix(P.creamLight, P.sand, 0.3), stroke(0.5)) +
      Array.from({ length: 18 }, (_, i) => {
        const col = i % 6;
        const row = Math.floor(i / 6);
        if (col + row > 6) return '';
        const color =
          [P.saffron, P.cobalt, P.turquoise, P.saffron, P.coral, P.cobalt][(col + row * 2) % 6] ??
          P.saffron;
        return rect(206 + col * 5, 163 + row * 3.6, 4, 3, color);
      }).join('') +
      path('M246 187 L244 178 H254 L252 187 Z', mix(P.sandDark, P.creamLight, 0.2), stroke(0.4)) +
      [247, 249.5, 252]
        .map((x, i) => rect(x, 176, 1.8, 1.8, [P.saffron, P.cobalt, P.turquoise][i] ?? P.saffron))
        .join(''),
    // Bicycles, as everyone in Ravenna rides, leaning by a post.
    rect(282, 168, 1.6, 19, P.navy) + bicycle(258, 187, P.coral) + bicycle(286, 187, P.turquoise),
    // A fountain in the square where two doves drink, as on the old mosaics.
    path('M134 178 H176 L172 187 H138 Z', STONE, stroke(0.6)) +
      rect(132, 175, 46, 3, mix(STONE, P.sandDark, 0.2), stroke(0.4)) +
      path('M136 176 Q155 172 174 176 Z', P.turquoise, 'opacity="0.8"') +
      rect(153, 166, 4, 9, STONE, stroke(0.4)) +
      path('M155 166 Q151 160 148 165 M155 166 Q159 160 162 165', line(P.turquoise, 1)) +
      dove(140, 175, false) +
      dove(170, 175, true),
    // Swallows over the square.
    birds([
      [106, 40],
      [120, 34],
      [134, 44],
    ]) +
      birds([
        [228, 56],
        [240, 50],
      ]),
  ],
  granada: [
    // The Sabika hill, wooded at its foot, with the red wall along its crest.
    path('M108 158 Q126 128 170 122 H320 V158 Z', mix(P.green, P.sandDark, 0.42)) +
      [
        [132, 138, 4],
        [150, 132, 5],
        [176, 136, 4],
        [204, 130, 5],
        [236, 134, 4],
        [262, 130, 5],
        [292, 136, 4],
      ]
        .map(([x, y, r]) =>
          circle(x ?? 0, y ?? 0, r ?? 0, mix(P.green, P.navy, 0.18), 'opacity="0.5"'),
        )
        .join('') +
      rect(122, 116, 198, 8, RED_WALL, stroke(0.7)) +
      crenels(122, 116, 198, 24, RED_WALL),
    // The Alcazaba, the old fort, with the bell of its watchtower.
    tower(124, 84, 22, 32, RED_LIGHT) +
      tower(150, 94, 18, 22, RED_LIGHT) +
      rect(130, 72, 10, 10, RED_LIGHT, stroke(0.6)) +
      archWindow(132.5, 74, 5, 8, P.navy) +
      path('M133.5 80 q1.5 -4 3 0 Z', P.saffron) +
      path('M129 72 L135 67 L141 72 Z', mix(P.coral, P.sandDark, 0.3)),
    // The tall square Comares tower.
    rect(204, 72, 34, 44, RED_LIGHT, stroke(0.9)) +
      crenels(204, 72, 34, 4, RED_LIGHT) +
      [212, 224].map((x) => archWindow(x, 80, 6, 10)).join('') +
      archWindow(218, 98, 6, 12) +
      shade(204.5, 72.5, 9, 43),
    // The palace halls with their low tiled roofs and arcades.
    rect(170, 102, 32, 14, RED_LIGHT, stroke(0.7)) +
      path('M168 102 L176 97 H196 L204 102 Z', mix(P.coral, P.sandDark, 0.3)) +
      rect(240, 94, 62, 22, RED_LIGHT, stroke(0.8)) +
      path('M237 94 L245 88 H297 L305 94 Z', mix(P.coral, P.sandDark, 0.3), stroke(0.5)) +
      Array.from({ length: 6 }, (_, i) => archWindow(245 + i * 9.4, 100, 5, 12, P.navy)).join('') +
      [176, 186, 196].map((x) => archWindow(x - 2, 106, 4, 8)).join(''),
    // Cypress walks of the Generalife gardens at the end of the hill.
    cypress(296, 118, 18) + cypress(306, 120, 26) + cypress(316, 120, 22),
    // The Albaicín: white houses climbing the hill across the valley.
    path('M0 158 V108 Q40 100 76 116 Q100 128 112 158 Z', mix(P.sand, P.creamDeep, 0.4)) +
      (
        [
          [4, 110, 14, 12],
          [20, 108, 16, 14],
          [38, 110, 14, 12],
          [54, 114, 14, 10],
          [0, 124, 16, 14],
          [18, 124, 18, 14],
          [38, 124, 16, 14],
          [56, 126, 16, 12],
          [74, 128, 14, 10],
          [4, 140, 18, 18],
          [26, 140, 20, 18],
          [50, 140, 18, 18],
          [72, 140, 18, 18],
          [92, 144, 14, 14],
        ] as const
      )
        .map(([x, y, w, h]) => whiteHouse(x, y, w, h))
        .join(''),
    // The bell tower of the church at the top of the Albaicín.
    rect(60, 94, 10, 30, P.creamLight, stroke(0.7)) +
      archWindow(62.5, 97, 5, 8, P.navy) +
      path('M59 94 L65 86 L71 94 Z', mix(P.coral, P.sandDark, 0.28)) +
      rect(64.4, 80, 1.2, 7, P.sandDark) +
      rect(62.5, 82, 5, 1.2, P.sandDark),
    // The fountain of the Court of the Lions: a basin borne by a ring of stone lions.
    rect(146, 182, 40, 5, STONE, stroke(0.5)) +
      [148, 156, 164, 172, 180]
        .map(
          (x) =>
            path(`M${x} 182 v-5 q0 -3 3 -3 h3 q2 0 2 -2 l2 2 v8 Z`, STONE, stroke(0.4)) +
            circle(x + 7, 175.5, 2.2, mix(STONE, P.sandDark, 0.35)),
        )
        .join('') +
      rect(162, 166, 8, 8, STONE, stroke(0.4)) +
      path('M150 168 Q166 174 182 168 L180 165 H152 Z', STONE, stroke(0.5)) +
      path(
        'M166 165 Q160 158 154 164 M166 165 Q172 158 178 164 M166 165 V158',
        line(P.turquoise, 1),
      ),
    // Orange trees in the courtyard.
    orangeTree(22, 180) + orangeTree(122, 182),
    // A guitarist playing on a rush chair.
    rect(206, 176, 12, 2, WOOD) +
      rect(207, 178, 1.6, 9, WOOD) +
      rect(216, 178, 1.6, 9, WOOD) +
      rect(216, 164, 1.6, 13, WOOD) +
      path('M208 176 V166 Q212 162 215 166 V176 Z', P.navy) +
      circle(212, 160, 3.2, mix(P.coral, P.sandDark, 0.4)) +
      path('M209 158 Q212 155 215 158 Z', P.navy) +
      path('M208 186 V178 M213 186 V178', line(P.navy, 2)) +
      path(
        'M200 176 q-3 -5 2 -7 q4 -1 6 2 l10 -8 l1 1 l-9 9 q2 4 -2 6 q-5 2 -8 -3 Z',
        P.saffron,
        stroke(0.5),
      ) +
      circle(204, 172, 1.2, P.sandDark),
    // A stall heaped with pomegranates, the fruit that gave the city its name.
    rect(236, 174, 52, 12, P.creamLight, stroke(0.6)) +
      Array.from({ length: 6 }, (_, k) =>
        path(
          `M${234 + k * 9} 174 L${237 + k * 9} 165 H${246 + k * 9} L${243 + k * 9} 174 Z`,
          k % 2 === 0 ? P.green : P.creamLight,
        ),
      ).join('') +
      [
        [244, 171],
        [250, 171],
        [256, 171],
        [262, 171],
        [268, 171],
        [274, 171],
        [247, 167],
        [253, 167],
        [259, 167],
        [265, 167],
        [271, 167],
      ]
        .map(([x, y]) => pomegranate(x ?? 0, y ?? 0))
        .join(''),
    // Swifts screaming round the towers.
    birds([
      [96, 44],
      [110, 38],
      [122, 48],
    ]) +
      birds([
        [178, 54],
        [190, 48],
      ]),
  ],
  yogyakarta: [
    // Rice paddies, their water catching the sky.
    rect(0, 140, W, 18, mix(P.green, P.creamLight, 0.4)) +
      [144, 149, 154]
        .map((y) =>
          path(
            `M0 ${y} Q80 ${y - 2} 160 ${y} T320 ${y}`,
            line(mix(P.turquoise, P.creamLight, 0.4), 1),
          ),
        )
        .join('') +
      Array.from({ length: 30 }, (_, i) =>
        path(`M${6 + i * 10.6} ${150 + (i % 3) * 2} v-4`, line(P.green, 1)),
      ).join(''),
    // A stupa temple on the hill: square terraces, rings of small stupas, one great stupa.
    rect(4, 150, 104, 8, ANDESITE, stroke(0.6)) +
      Array.from(
        { length: 5 },
        (_, i) =>
          rect(
            8 + i * 6,
            141 - i * 9,
            96 - i * 12,
            9,
            i % 2 === 0 ? ANDESITE_LIGHT : ANDESITE,
            stroke(0.5),
          ) +
          Array.from({ length: Math.round((96 - i * 12) / 8) }, (_, k) =>
            rect(10 + i * 6 + k * 8, 143.5 - i * 9, 4, 3, P.navy, 'opacity="0.18"'),
          ).join(''),
      ).join('') +
      [40, 50, 60, 70].map((x) => stupa(x, 105, 3.6, ANDESITE_LIGHT)).join('') +
      [46, 56, 66].map((x) => stupa(x, 98, 3.6, ANDESITE_LIGHT)).join('') +
      stupa(56, 92, 9, ANDESITE_LIGHT),
    // Prambanan: the tall temple of Shiva between two smaller shrines.
    prambanan(188, GROUND, 0.62) + prambanan(250, GROUND, 0.62) + prambanan(219, GROUND, 1),
    // A joglo pavilion of the palace, its high roof on carved wooden posts.
    rect(110, 150, 62, 8, ANDESITE_LIGHT, stroke(0.6)) +
      [116, 132, 148, 164].map((x) => rect(x, 128, 2.4, 22, WOOD)).join('') +
      path('M104 130 L118 120 H164 L178 130 Z', JOGLO_ROOF, stroke(0.6)) +
      path('M124 120 L134 103 H148 L158 120 Z', JOGLO_ROOF, stroke(0.6)) +
      rect(132, 101.5, 18, 2, P.saffron) +
      path('M118 120 H164', line(P.saffron, 0.8)),
    // The Tugu, the white pillar at the city's crossroads.
    rect(271, 148, 18, 10, P.white, stroke(0.7)) +
      path('M275 148 L277 116 H283 L285 148 Z', P.white, stroke(0.7)) +
      path('M276 116 Q280 104 284 116 Z', P.white, stroke(0.6)) +
      path('M277 112 Q280 110 283 112', line(P.sandDark, 0.6)) +
      rect(279.3, 98, 1.4, 7, P.saffron) +
      circle(280, 97, 1.8, P.saffron),
    // Coconut palms.
    coconutPalm(300, GROUND, 46, -4) +
      coconutPalm(314, GROUND, 38, 3) +
      coconutPalm(108, GROUND, 34, 2),
    // A banyan tree of the palace square, its roots hanging like curtains.
    rect(10, 150, 5, 30, WOOD) +
      circle(12, 140, 15, LEAF) +
      circle(2, 146, 9, LEAF) +
      circle(24, 146, 9, LEAF) +
      [4, 8, 18, 22].map((x) => path(`M${x} 148 V${170 + (x % 3) * 3}`, line(WOOD, 0.8))).join(''),
    // A becak, the pedal rickshaw, waiting for a fare.
    path('M36 178 V168 Q36 160 46 160 H54 V178 Z', P.coral, stroke(0.6)) +
      path('M34 166 Q44 156 58 160 L56 163 Q44 160 37 168 Z', P.cobalt) +
      circle(38, 182, 5, 'none', `stroke="${P.navy}" stroke-width="1.2"`) +
      circle(54, 182, 5, 'none', `stroke="${P.navy}" stroke-width="1.2"`) +
      path('M54 178 L66 178 L72 182 M64 178 L66 170 H70', line(P.navy, 1.2)) +
      circle(74, 182, 5, 'none', `stroke="${P.navy}" stroke-width="1.2"`) +
      path('M66 170 L70 160', line(P.navy, 2)) +
      circle(71, 157, 2.4, mix(P.coral, P.sandDark, 0.45)) +
      path('M67 155 Q71 151 75 155 Z', P.saffron),
    // Batik cloths hung out to dry.
    rect(96, 160, 1.4, 27, WOOD) +
      rect(170, 160, 1.4, 27, WOOD) +
      path('M96 161 Q133 166 171 161', line(P.sandDark, 0.8)) +
      batikCloth(100, 162, P.saffron, mix(P.sandDark, P.navy, 0.3), 0) +
      batikCloth(124, 164, mix(P.sandDark, P.coral, 0.2), P.creamLight, 1) +
      batikCloth(148, 162, P.cobalt, P.creamLight, 2),
    // A gamelan gong on its carved frame, with a saron before it.
    `<g transform="translate(-6 0)">` +
      rect(190, 158, 2.4, 28, WOOD) +
      rect(224, 158, 2.4, 28, WOOD) +
      path('M186 158 H230 M186 158 q-3 -4 1 -6 M230 158 q3 -4 -1 -6', line(P.coral, 2.2)) +
      path('M208 159 V162', line(P.sandDark, 0.8)) +
      circle(208, 171, 9, P.saffron, stroke(0.6)) +
      circle(208, 171, 3, mix(P.saffron, P.sandDark, 0.35)) +
      rect(194, 183, 28, 4, WOOD, stroke(0.4)) +
      Array.from({ length: 6 }, (_, i) => rect(196 + i * 4.3, 181, 3.2, 2, P.saffron)).join('') +
      `</g>`,
    // A shadow puppet play: the lamp, the white screen and a puppet in profile.
    `<g transform="translate(-16 0)">` +
      rect(242, 150, 46, 30, P.creamLight, stroke(0.7)) +
      rect(240, 180, 50, 5, mix(P.green, P.sandDark, 0.3)) +
      rect(242, 148, 46, 2.4, WOOD) +
      path(
        'M262 176 L263 166 Q258 166 258 160 Q259 156 263 157 L264 154 Q266 151 268 154 L272 156 L268 158 L269 163 L276 160 L277 162 L269 167 L268 176 Z',
        TILE_HEX.aubergine,
        'opacity="0.85"',
      ) +
      path('M266 176 V186', line(P.sandDark, 0.8)) +
      path('M265 144 q2 -4 0 -6 q-2 2 0 6 Z', P.saffron) +
      rect(264, 144, 2, 4, P.sandDark) +
      `</g>`,
    // Egrets flying home over the paddies.
    birds([
      [140, 40],
      [154, 34],
      [166, 44],
    ]) +
      birds([
        [70, 52],
        [82, 46],
      ]),
  ],
};
