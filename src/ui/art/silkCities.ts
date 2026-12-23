import { mix, PALETTE as P, TILE_HEX } from '../theme';
import {
  birds,
  circle,
  crenels,
  cypress,
  GROUND,
  H,
  path,
  rect,
  shade,
  W,
  WATER,
} from './cityParts';

/**
 * Three more tile traditions: Timurid Samarkand, Delft blue and Jaipur, the pink city.
 * Twelve pieces each, drawn back to front; the last ones stand in the foreground or the
 * sky, so a later piece never hides an earlier one.
 */
export type SilkCity = 'samarkand' | 'delft' | 'jaipur';

const stroke = (width = 1): string => `stroke="${P.sandDark}" stroke-width="${width}"`;
const PINK = mix(P.coral, P.creamLight, 0.45);
const PINK_DEEP = mix(P.coral, P.creamLight, 0.18);
const BRICK = mix(P.coral, P.sandDark, 0.5);

/** A pointed (four-centred) arch opening, as on Timurid and Mughal portals. */
function pointedArch(cx: number, base: number, w: number, h: number, fill: string): string {
  const r = w / 2;
  const spring = base - h + w * 0.7;
  return path(
    `M${cx - r} ${base} V${spring} Q${cx - r} ${base - h + w * 0.18} ${cx} ${base - h} ` +
      `Q${cx + r} ${base - h + w * 0.18} ${cx + r} ${spring} V${base} Z`,
    fill,
  );
}

/** Ribbed Timurid melon dome on a drum. */
function ribbedDome(cx: number, base: number, r: number): string {
  const drum = rect(cx - r * 0.8, base - r * 0.5, r * 1.6, r * 0.5, P.cobalt, stroke(0.8));
  const top = base - r * 0.5;
  const ribs = [-0.5, 0, 0.5]
    .map((k) =>
      path(
        `M${cx + k * r * 0.9} ${top} Q${cx + k * r * 1.1} ${top - r} ${cx} ${top - r * 1.25}`,
        'none',
        `stroke="${P.white}" stroke-width="0.9" opacity="0.55"`,
      ),
    )
    .join('');
  return (
    drum +
    path(
      `M${cx - r} ${top} Q${cx - r * 1.05} ${top - r * 1.05} ${cx} ${top - r * 1.3} ` +
        `Q${cx + r * 1.05} ${top - r * 1.05} ${cx + r} ${top} Z`,
      P.turquoise,
    ) +
    path(
      `M${cx - r} ${top} Q${cx - r * 1.05} ${top - r * 1.05} ${cx} ${top - r * 1.3} V${top} Z`,
      P.navy,
      'opacity="0.12"',
    ) +
    ribs +
    rect(cx - 0.7, top - r * 1.3 - 6, 1.4, 6, P.saffron)
  );
}

/** Timurid portal (pishtaq): a tall frame of tile around a deep pointed niche. */
function pishtaq(x: number, top: number, w: number): string {
  const h = GROUND - top;
  const cx = x + w / 2;
  return (
    rect(x, top, w, h, P.sand, stroke(1.2)) +
    rect(x + w * 0.1, top + w * 0.1, w * 0.8, h - w * 0.1, P.cobalt) +
    Array.from({ length: 6 }, (_, i) =>
      circle(x + w * 0.1 + (w * 0.8 * (i + 0.5)) / 6, top + w * 0.17, w * 0.035, P.turquoise),
    ).join('') +
    pointedArch(cx, GROUND, w * 0.56, h * 0.74, P.turquoise) +
    pointedArch(cx, GROUND, w * 0.44, h * 0.66, P.navy) +
    rect(x + w * 0.1, top + w * 0.1, w * 0.8, 1.4, P.saffron) +
    shade(x + 0.6, top + 0.6, w * 0.08, h - 1.2)
  );
}

function slimMinaret(x: number, top: number): string {
  const w = 9;
  return (
    path(
      `M${x} ${GROUND} L${x + 1.4} ${top} H${x + w - 1.4} L${x + w} ${GROUND} Z`,
      P.sand,
      stroke(),
    ) +
    [0.25, 0.5, 0.75]
      .map((k) => rect(x + 0.6, top + (GROUND - top) * k, w - 1.2, 3, P.turquoise))
      .join('') +
    rect(x - 1.5, top - 4, w + 3, 4, P.cobalt) +
    path(`M${x} ${top - 4} Q${x + w / 2} ${top - 13} ${x + w} ${top - 4} Z`, P.turquoise)
  );
}

function stepGable(x: number, w: number, top: number, fill: string): string {
  const s = w / 6;
  return path(
    `M${x} 150 V${top + 3 * s} H${x + s} V${top + 2 * s} H${x + 2 * s} V${top + s} H${x + 2.5 * s} ` +
      `V${top} H${x + 3.5 * s} V${top + s} H${x + 4 * s} V${top + 2 * s} H${x + 5 * s} ` +
      `V${top + 3 * s} H${x + w} V150 Z`,
    fill,
    stroke(0.9),
  );
}

function canalHouse(x: number, w: number, top: number, fill: string): string {
  const rows = Math.floor((150 - top - w * 0.6) / 13);
  const windows = Array.from({ length: rows }, (_, r) =>
    [0.22, 0.58]
      .map((k) =>
        rect(
          x + w * k,
          top + w * 0.62 + r * 13,
          w * 0.2,
          8,
          P.creamLight,
          `stroke="${P.navy}" stroke-width="0.6"`,
        ),
      )
      .join(''),
  ).join('');
  return (
    stepGable(x, w, top, fill) +
    windows +
    rect(x + w * 0.38, 140, w * 0.24, 10, P.navy) +
    shade(x + 0.5, top + w * 0.5, w * 0.16, 150 - top - w * 0.5)
  );
}

function tulipRow(x: number, y: number, count: number): string {
  const colors = [P.coral, P.saffron, P.cobalt, P.coral, P.creamLight];
  return Array.from({ length: count }, (_, i) => {
    const tx = x + i * 7;
    return (
      rect(tx - 0.5, y, 1, 6, P.green) +
      path(
        `M${tx - 2.4} ${y} Q${tx} ${y - 6} ${tx + 2.4} ${y} Z`,
        colors[i % colors.length] ?? P.coral,
      )
    );
  }).join('');
}

function chhatri(cx: number, base: number, w: number): string {
  const h = w * 0.8;
  return (
    rect(cx - w / 2, base - 3, w, 3, PINK, stroke(0.6)) +
    [0, 1, 2, 3]
      .map((i) => rect(cx - w / 2 + 1 + (i * (w - 4)) / 3, base - h, 2, h - 3, P.creamLight))
      .join('') +
    rect(cx - w / 2 - 2, base - h - 3, w + 4, 3, PINK_DEEP) +
    path(
      `M${cx - w / 2} ${base - h - 3} Q${cx - w / 2} ${base - h - w * 0.75} ${cx} ${base - h - w * 0.8} ` +
        `Q${cx + w / 2} ${base - h - w * 0.75} ${cx + w / 2} ${base - h - 3} Z`,
      P.creamLight,
      stroke(0.6),
    ) +
    rect(cx - 0.6, base - h - w * 0.8 - 4, 1.2, 4, P.saffron)
  );
}

function palm(x: number, base: number, height: number): string {
  const top = base - height;
  return (
    path(
      `M${x} ${base} Q${x + 3} ${base - height / 2} ${x + 1} ${top}`,
      'none',
      `stroke="${P.sandDark}" stroke-width="2.4"`,
    ) +
    [-150, -110, -70, -30, 10]
      .map((deg) => {
        const a = (deg * Math.PI) / 180;
        return path(
          `M${x + 1} ${top} Q${x + 1 + Math.cos(a) * 9} ${top + Math.sin(a) * 9 - 4} ${x + 1 + Math.cos(a) * 15} ${top + Math.sin(a) * 6 + 5}`,
          'none',
          `stroke="${P.green}" stroke-width="2.6" stroke-linecap="round"`,
        );
      })
      .join('')
  );
}

const GROUND_STRIP = rect(0, GROUND, W, H - GROUND, P.sand, 'opacity="0.55"');

export const SILK_BACKDROPS: Record<SilkCity, string> = {
  samarkand:
    path(
      'M0 118 L40 98 L84 110 L130 92 L176 108 L226 94 L272 108 L320 98 V150 H0 Z',
      P.creamDeep,
      'opacity="0.75"',
    ) +
    path(`M0 128 Q80 116 160 124 T320 122 V${GROUND} H0 Z`, P.creamDeep) +
    GROUND_STRIP,
  delft: path(`M0 134 Q80 128 160 132 T320 130 V${GROUND} H0 Z`, P.creamDeep) + GROUND_STRIP,
  jaipur:
    path(
      'M0 110 Q40 84 90 100 Q140 78 190 96 Q240 80 320 98 V150 H0 Z',
      P.creamDeep,
      'opacity="0.8"',
    ) +
    // The hill fort's wall running along the ridge.
    path(
      'M10 104 Q40 90 88 101 Q140 82 188 98 Q236 84 300 98',
      'none',
      `stroke="${P.sandDark}" stroke-width="1.6" stroke-dasharray="3 1.5" opacity="0.55"`,
    ) +
    path(`M0 128 Q70 118 150 126 T320 124 V${GROUND} H0 Z`, P.creamDeep) +
    GROUND_STRIP,
};

export const SILK_PIECES: Record<SilkCity, readonly string[]> = {
  samarkand: [
    // The square: a brick platform with a tile frieze along its top.
    rect(6, 132, 308, 26, P.sand, stroke(1.2)) +
      Array.from({ length: 38 }, (_, i) =>
        rect(8 + i * 8, 134, 6, 4, i % 2 === 0 ? P.turquoise : P.cobalt),
      ).join(''),
    pishtaq(120, 64, 80),
    pishtaq(34, 88, 60),
    pishtaq(226, 88, 60),
    ribbedDome(160, 64, 20),
    slimMinaret(106, 46) + slimMinaret(205, 46),
    ribbedDome(64, 88, 12) + ribbedDome(256, 88, 12),
    cypress(22, 158, 44) + cypress(298, 158, 40) + cypress(14, 158, 30),
    // A melon stall in the bazaar.
    rect(44, 170, 50, 6, P.sandDark) +
      path('M40 170 L50 160 H88 L98 170 Z', P.coral) +
      [52, 62, 72, 82]
        .map((x, i) => circle(x, 167, 3.4, i % 2 === 0 ? P.saffron : P.green, stroke(0.5)))
        .join('') +
      rect(46, 176, 2, 8, P.sandDark) +
      rect(90, 176, 2, 8, P.sandDark),
    // A camel caravan crossing the square.
    [228, 262]
      .map(
        (x) =>
          path(
            `M${x} 172 Q${x + 2} 160 ${x + 8} 162 Q${x + 12} 154 ${x + 16} 162 Q${x + 20} 156 ${x + 24} 162 ` +
              `L${x + 30} 156 L${x + 33} 158 L${x + 28} 166 Q${x + 26} 172 ${x + 22} 172 Z`,
            P.saffron,
            stroke(0.7),
          ) +
          [3, 8, 18, 23].map((dx) => rect(x + dx, 171, 1.8, 11, P.sandDark)).join('') +
          rect(x + 8, 158, 12, 3, P.coral),
      )
      .join(''),
    // A suzani hung out to air, embroidered with sun roundels.
    rect(130, 162, 1.4, 22, P.sandDark) +
      rect(188, 162, 1.4, 22, P.sandDark) +
      rect(134, 164, 52, 16, P.creamLight, stroke(0.6)) +
      [146, 160, 174]
        .map((x) => circle(x, 172, 4.6, P.coral) + circle(x, 172, 2, TILE_HEX.aubergine))
        .join(''),
    birds([
      [46, 44],
      [60, 38],
      [74, 48],
    ]),
  ],
  delft: [
    // The canal and its brick quay.
    rect(0, 150, W, 8, BRICK, stroke(0.8)) +
      rect(0, GROUND, W, 20, P.turquoise, WATER) +
      rect(0, 178, W, 12, P.sand, stroke(0.6)),
    canalHouse(8, 26, 92, BRICK) +
      canalHouse(36, 24, 100, P.creamLight) +
      canalHouse(62, 28, 88, P.sand),
    canalHouse(200, 26, 96, P.sand) + canalHouse(228, 24, 90, BRICK),
    // The church tower and its spire.
    rect(102, 70, 22, 80, P.sand, stroke(1.2)) +
      rect(105, 56, 16, 14, P.creamLight, stroke()) +
      rect(108, 44, 10, 12, P.creamLight, stroke()) +
      path('M107 44 L113 14 L119 44 Z', P.navy) +
      circle(113, 80, 5, P.creamLight, stroke(0.8)) +
      [96, 112, 128].map((y) => rect(109, y, 8, 10, P.navy)).join('') +
      shade(102.6, 70.6, 6, 78.8),
    // The town hall with its blue shutters.
    rect(134, 96, 56, 54, P.creamLight, stroke(1.2)) +
      path('M130 96 L162 76 L194 96 Z', P.sand, stroke()) +
      circle(162, 88, 4, P.cobalt) +
      [0, 1, 2]
        .map((r) =>
          [140, 156, 172]
            .map(
              (x) =>
                rect(x, 102 + r * 14, 10, 9, P.cobalt) +
                rect(x + 3.5, 102 + r * 14, 3, 9, P.creamLight),
            )
            .join(''),
        )
        .join('') +
      rect(156, 140, 12, 10, P.navy),
    // The windmill, sails turned to the wind.
    path('M268 150 L274 104 H290 L296 150 Z', P.sand, stroke(1.2)) +
      path('M270 106 Q282 92 294 106 Z', P.navy) +
      rect(279, 136, 6, 14, P.navy) +
      [20, 110, 200, 290]
        .map((deg) => {
          const a = (deg * Math.PI) / 180;
          const ex = 282 + Math.cos(a) * 30;
          const ey = 100 + Math.sin(a) * 30;
          return (
            path(
              `M282 100 L${ex} ${ey}`,
              'none',
              `stroke="${P.creamLight}" stroke-width="5" stroke-linecap="square"`,
            ) + path(`M282 100 L${ex} ${ey}`, 'none', `stroke="${P.sandDark}" stroke-width="0.8"`)
          );
        })
        .join('') +
      circle(282, 100, 2.4, P.navy),
    // A brick bridge over the canal, the water showing through its arch.
    path(
      'M118 146 H202 V174 H118 Z M134 174 V166 Q134 152 160 152 Q186 152 186 166 V174 Z',
      BRICK,
      `${stroke(0.8)} fill-rule="evenodd"`,
    ) +
      path(
        'M131 174 V166 Q131 149 160 149 Q189 149 189 166 V174',
        'none',
        `stroke="${P.sand}" stroke-width="2"`,
      ) +
      rect(116, 142, 88, 4, P.sand, stroke(0.6)),
    tulipRow(8, 182, 13),
    // A barge on the canal.
    path('M222 166 H266 L260 174 H228 Z', P.cobalt) +
      rect(232, 160, 18, 6, P.creamLight, stroke(0.6)) +
      rect(236, 162, 4, 3, P.cobalt) +
      rect(243, 162, 4, 3, P.cobalt),
    // Street lamps along the quay.
    [100, 214, 306]
      .map((x) => rect(x, 160, 1.6, 20, P.navy) + rect(x - 2, 156, 5.6, 5, P.saffron, stroke(0.5)))
      .join(''),
    // Delftware vases on a stall.
    rect(226, 182, 64, 4, P.sandDark) +
      [232, 248, 264, 280]
        .map(
          (x, i) =>
            path(
              `M${x} 182 Q${x - 5} 176 ${x - 2} ${172 - (i % 2) * 2} H${x + 2} Q${x + 5} 176 ${x} 182 Z`,
              P.white,
              stroke(0.5),
            ) + circle(x, 177, 1.6, P.cobalt),
        )
        .join(''),
    birds([
      [176, 40],
      [190, 34],
      [204, 44],
    ]),
  ],
  jaipur: [
    // The pink city wall.
    rect(8, 126, 304, 32, PINK, stroke(1.2)) +
      crenels(8, 126, 304, 30, PINK) +
      Array.from({ length: 15 }, (_, i) => rect(16 + i * 20, 136, 6, 10, PINK_DEEP)).join(''),
    // The palace of winds: tiers of latticed windows.
    [0, 1, 2, 3, 4]
      .map((tier) => {
        const w = 84 - tier * 14;
        const y = 128 - tier * 18;
        const x = 160 - w / 2;
        return (
          rect(x, y, w, 18, PINK, stroke(0.9)) +
          Array.from({ length: Math.floor(w / 9) }, (_, i) =>
            path(
              `M${x + 3 + i * 9} ${y + 15} V${y + 8} Q${x + 6 + i * 9} ${y + 3} ${x + 9 + i * 9} ${y + 8} V${y + 15} Z`,
              P.creamLight,
              stroke(0.5),
            ),
          ).join('')
        );
      })
      .join('') +
      rect(118, 146, 84, 12, PINK_DEEP, stroke(0.9)) +
      rect(152, 146, 16, 12, P.navy),
    // The city gate, crowned by a pavilion.
    rect(40, 92, 52, 66, PINK, stroke(1.2)) +
      pointedArch(66, GROUND, 24, 42, P.creamLight) +
      pointedArch(66, GROUND, 18, 38, P.navy) +
      [48, 80].map((x) => circle(x, 104, 3, P.creamLight, stroke(0.5))).join('') +
      chhatri(66, 92, 22),
    // Pavilions on a terrace.
    rect(222, 120, 66, 6, PINK_DEEP, stroke(0.8)) + chhatri(236, 120, 18) + chhatri(272, 120, 18),
    // A crown of small domes on the palace.
    chhatri(160, 56, 14) +
      chhatri(142.5, 74, 7) +
      chhatri(177.5, 74, 7) +
      chhatri(135.5, 92, 6) +
      chhatri(184.5, 92, 6),
    // A temple spire between gate and palace.
    rect(94, 150, 26, 8, mix(P.coral, P.sandDark, 0.35), stroke(0.8)) +
      path(
        'M98 150 V124 Q98 100 107 88 Q116 100 116 124 V150 Z',
        mix(P.coral, P.creamLight, 0.5),
        stroke(1),
      ) +
      [140, 130, 120, 110, 100]
        .map((y) =>
          path(
            `M${99 + (140 - y) * 0.06} ${y} H${115 - (140 - y) * 0.06}`,
            'none',
            `stroke="${mix(P.coral, P.sandDark, 0.3)}" stroke-width="1" opacity="0.7"`,
          ),
        )
        .join('') +
      path(
        'M98 140 Q93 132 98 124 Z M116 140 Q121 132 116 124 Z',
        mix(P.coral, P.creamLight, 0.38),
        stroke(0.6),
      ) +
      path('M107 143 V136 A3 3 0 0 1 113 136 V143 Z', P.navy, 'opacity="0.8"') +
      path('M102 88 Q107 84 112 88 Z', mix(P.coral, P.sandDark, 0.3)) +
      circle(107, 83, 2.2, P.saffron) +
      rect(106.6, 72, 0.8, 9, P.sandDark) +
      path('M107.4 72 L114 74.5 L107.4 77 Z', P.saffron),
    palm(18, 158, 50) + palm(300, 158, 46),
    // The bazaar, under striped awnings.
    [20, 52]
      .map(
        (x, i) =>
          rect(x, 168, 28, 14, P.creamLight, stroke(0.6)) +
          Array.from({ length: 4 }, (_, k) =>
            path(
              `M${x - 2 + k * 8} 168 L${x + 1 + k * 8} 160 H${x + 9 + k * 8} L${x + 6 + k * 8} 168 Z`,
              k % 2 === 0 ? (i === 0 ? P.saffron : P.turquoise) : P.creamLight,
            ),
          ).join('') +
          [5, 13, 21]
            .map((dx, k) => circle(x + dx, 178, 2.4, [P.coral, P.saffron, P.green][k] ?? P.coral))
            .join(''),
      )
      .join(''),
    // A painted elephant in its finery.
    path(
      'M226 178 V166 Q226 152 244 150 H262 Q276 150 278 162 Q282 168 280 182 H274 V172 Q270 176 262 176 ' +
        'V184 H256 V176 H244 V184 H238 V176 Q232 176 232 184 H226 Z',
      mix(P.sandDark, P.creamLight, 0.3),
      stroke(0.8),
    ) +
      path(
        'M278 162 Q286 166 284 176',
        'none',
        `stroke="${mix(P.sandDark, P.creamLight, 0.3)}" stroke-width="3"`,
      ) +
      path('M240 150 H264 V156 H240 Z', P.coral) +
      rect(244, 140, 16, 10, P.saffron, stroke(0.6)) +
      path('M242 140 Q252 130 262 140 Z', P.coral) +
      circle(270, 158, 1.2, P.navy) +
      path('M266 152 Q272 150 274 158 Q270 160 266 156 Z', TILE_HEX.aubergine),
    // Kites over the city, as at the kite festival.
    [
      [30, 30, P.coral],
      [214, 28, P.turquoise],
      [250, 50, P.saffron],
    ]
      .map(
        ([x, y, c]) =>
          path(
            `M${x} ${Number(y) - 7} L${Number(x) + 6} ${y} L${x} ${Number(y) + 7} L${Number(x) - 6} ${y} Z`,
            String(c),
          ) +
          path(
            `M${x} ${Number(y) + 7} Q${Number(x) + 6} ${Number(y) + 20} ${Number(x) - 3} ${Number(y) + 32}`,
            'none',
            `stroke="${P.sandDark}" stroke-width="0.6" opacity="0.7"`,
          ),
      )
      .join(''),
    // Marigold garlands strung across the street.
    [
      [100, 120],
      [198, 214],
    ]
      .map(([a, b]) =>
        path(
          `M${a} 162 Q${((a ?? 0) + (b ?? 0)) / 2} 172 ${b} 162`,
          'none',
          `stroke="${P.saffron}" stroke-width="2.4" stroke-dasharray="2 1"`,
        ),
      )
      .join('') + [100, 120, 198, 214].map((x) => rect(x - 0.8, 160, 1.6, 26, P.sandDark)).join(''),
    birds([
      [128, 30],
      [142, 24],
      [156, 34],
    ]),
  ],
};
