import { PALETTE as P, TILE_HEX } from '../theme';
import { archWindow, birds, circle, crenels, GROUND, H, path, rect, W } from './cityParts';

/**
 * Tile traditions beyond Anatolia: Fez zellige, Lisbon azulejo, Puebla Talavera and
 * Kyoto. Twelve pieces each, drawn back to front so a later piece never hides an
 * earlier one.
 */
export type WorldCity = 'fez' | 'lisbon' | 'puebla' | 'kyoto';

const stroke = (width = 1): string => `stroke="${P.sandDark}" stroke-width="${width}"`;

function palm(x: number, base: number, height: number): string {
  const top = base - height;
  const fronds = [-60, -25, 10, 45, 80, 120]
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      const ex = x + Math.cos(a) * 16;
      const ey = top + Math.sin(a) * 9 + 6;
      return path(
        `M${x} ${top} Q${(x + ex) / 2} ${top - 8} ${ex} ${ey}`,
        'none',
        `stroke="${P.green}" stroke-width="3.2" stroke-linecap="round"`,
      );
    })
    .join('');
  return (
    path(
      `M${x - 2} ${base} Q${x - 4} ${base - height / 2} ${x} ${top} L${x + 2} ${top} Q${x} ${base - height / 2} ${x + 2} ${base} Z`,
      P.sandDark,
    ) + fronds
  );
}

/** Moroccan merlons: small stepped points along a wall top. */
function merlons(x: number, y: number, w: number, count: number, fill: string): string {
  const step = w / count;
  return Array.from({ length: count }, (_, i) =>
    path(
      `M${x + i * step + step * 0.15} ${y} V${y - 4} L${x + i * step + step / 2} ${y - 8} L${x + i * step + step * 0.85} ${y - 4} V${y} Z`,
      fill,
    ),
  ).join('');
}

function horseshoeArch(cx: number, base: number, w: number, h: number, fill: string): string {
  const r = w / 2;
  return path(
    `M${cx - r * 0.8} ${base} V${base - h + r} A${r} ${r} 0 1 1 ${cx + r * 0.8} ${base - h + r} V${base} Z`,
    fill,
  );
}

function tagine(x: number, base: number, color: string): string {
  return (
    path(`M${x - 9} ${base} H${x + 9} L${x + 7} ${base - 3} H${x - 7} Z`, color) +
    path(`M${x - 7} ${base - 3} L${x} ${base - 15} L${x + 7} ${base - 3} Z`, color, stroke(0.6)) +
    circle(x, base - 15, 1.6, P.saffron)
  );
}

function pastelHouse(x: number, base: number, w: number, h: number, wall: string): string {
  const windows = Array.from({ length: Math.max(1, Math.floor(w / 10)) }, (_, i) =>
    rect(x + 4 + i * 10, base - h + 6, 4, 6, P.navy),
  ).join('');
  return (
    rect(x, base - h, w, h, wall, stroke(0.8)) +
    path(
      `M${x - 2} ${base - h} L${x + w / 2} ${base - h - 7} L${x + w + 2} ${base - h} Z`,
      P.coral,
    ) +
    windows
  );
}

function talaveraPanel(x: number, y: number, cols: number, rows: number): string {
  let out = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out += rect(x + c * 5, y + r * 5, 4.4, 4.4, (r + c) % 2 === 0 ? P.cobalt : P.white);
    }
  }
  return out;
}

function talaveraDome(cx: number, base: number, r: number): string {
  const tiles = Array.from({ length: 6 }, (_, i) => {
    const a0 = Math.PI + (i * Math.PI) / 6;
    const a1 = Math.PI + ((i + 1) * Math.PI) / 6;
    return path(
      `M${cx} ${base} L${cx + Math.cos(a0) * r} ${base + Math.sin(a0) * r * 0.95} A${r} ${r * 0.95} 0 0 1 ${cx + Math.cos(a1) * r} ${base + Math.sin(a1) * r * 0.95} Z`,
      i % 2 === 0 ? P.saffron : P.cobalt,
    );
  }).join('');
  return (
    tiles +
    rect(cx - 1, base - r - 8, 2, 8, P.navy) +
    path(`M${cx - 4} ${base - r - 5} H${cx + 4}`, 'none', `stroke="${P.navy}" stroke-width="1.5"`)
  );
}

function bellTower(x: number, base: number, w: number, h: number): string {
  return (
    rect(x, base - h, w, h, P.creamLight, stroke(1)) +
    archWindow(x + w / 2 - 4, base - h + 6, 8, 12) +
    archWindow(x + w / 2 - 3, base - h * 0.45, 6, 10) +
    rect(x - 2, base - h - 3, w + 4, 3, P.creamDeep) +
    talaveraDome(x + w / 2, base - h - 3, w / 2)
  );
}

function pagodaRoof(cx: number, y: number, w: number): string {
  return path(
    `M${cx - w / 2 - 6} ${y + 1} Q${cx - w / 2} ${y - 1} ${cx - w / 2 + 4} ${y - 5} H${cx + w / 2 - 4} Q${cx + w / 2} ${y - 1} ${cx + w / 2 + 6} ${y + 1} Z`,
    P.navy,
  );
}

/** The sky itself is painted by cityArt (or left to the page behind it). */
const BACKDROP_BASE = (sun: string): string => circle(272, 38, 18, sun, 'opacity="0.85"');
const GROUND_STRIP = rect(0, GROUND, W, H - GROUND, P.sand, 'opacity="0.55"');

export const WORLD_BACKDROPS: Record<WorldCity, string> = {
  fez:
    BACKDROP_BASE(P.saffron) +
    path(`M0 116 Q50 96 110 108 T220 100 T320 112 V${GROUND} H0 Z`, P.creamDeep) +
    GROUND_STRIP,
  lisbon:
    BACKDROP_BASE(P.saffron) +
    path(`M0 150 V96 Q30 70 80 74 Q130 80 160 110 T320 128 V150 Z`, P.creamDeep) +
    GROUND_STRIP,
  puebla:
    BACKDROP_BASE(P.saffron) +
    path('M178 132 L236 62 Q242 56 248 62 L310 132 Z', P.creamDeep) +
    path('M228 72 L236 62 Q242 56 248 62 L256 72 Q248 70 242 74 Q236 70 228 72 Z', P.white) +
    path(`M0 126 Q70 110 150 122 T320 124 V${GROUND} H0 Z`, P.creamDeep) +
    GROUND_STRIP,
  kyoto:
    BACKDROP_BASE(P.coral) +
    path(
      'M0 120 Q40 88 90 104 Q140 76 200 100 Q250 82 320 104 V150 H0 Z',
      P.creamDeep,
      'opacity="0.7"',
    ) +
    path(`M0 128 Q60 112 130 124 T320 120 V${GROUND} H0 Z`, P.creamDeep) +
    GROUND_STRIP,
};

export const WORLD_PIECES: Record<WorldCity, readonly string[]> = {
  fez: [
    rect(6, 118, 308, 40, P.sand, stroke(1.2)) + merlons(6, 118, 308, 26, P.sand),
    rect(20, 98, 44, 20, P.creamLight, stroke()) +
      rect(64, 104, 30, 14, P.creamDeep, stroke()) +
      rect(94, 96, 26, 22, P.creamLight, stroke()) +
      [28, 44, 70, 100, 110].map((x, i) => rect(x, 104 + (i % 2) * 2, 4, 6, P.navy)).join(''),
    path('M58 104 L72 94 L86 104 Z', P.green) +
      path('M90 96 L107 86 L124 96 Z', P.green) +
      path('M16 98 L30 90 L44 98 Z', P.green),
    rect(124, 84, 72, 74, P.sand, stroke(1.2)) +
      merlons(124, 84, 72, 6, P.sand) +
      horseshoeArch(160, 158, 34, 52, P.cobalt) +
      horseshoeArch(160, 158, 26, 46, P.navy) +
      Array.from({ length: 7 }, (_, i) =>
        rect(130 + i * 9.5, 92, 6, 6, i % 2 === 0 ? P.cobalt : P.turquoise),
      ).join(''),
    rect(222, 46, 22, 112, P.creamLight, stroke(1.2)) +
      rect(222, 56, 22, 10, P.green) +
      Array.from({ length: 3 }, (_, i) => rect(225 + i * 6.5, 58, 3.5, 6, P.creamLight)).join('') +
      archWindow(229, 76, 8, 14) +
      archWindow(229, 104, 8, 14) +
      rect(227, 34, 12, 12, P.creamLight, stroke()) +
      rect(227, 34, 12, 3, P.green) +
      rect(232.5, 20, 1, 14, P.saffron) +
      [22, 26, 30].map((y) => circle(233, y, 2, P.saffron)).join(''),
    rect(254, 124, 58, 34, P.creamDeep, stroke()) +
      Array.from({ length: 4 }, (_, i) =>
        path(`M${254 + i * 14.5} 124 h14.5 l-2 8 h-10.5 Z`, i % 2 === 0 ? P.coral : P.saffron),
      ).join('') +
      [262, 276, 290, 304].map((x) => archWindow(x - 3, 138, 6, 12)).join(''),
    palm(206, 158, 46) + palm(306, 118, 30),
    [140, 160, 180]
      .map(
        (x) =>
          path(`M${x} 70 v6`, 'none', `stroke="${P.navy}" stroke-width="0.8"`) +
          path(`M${x - 4} 76 h8 l-2 8 h-4 Z`, P.saffron, stroke(0.6)),
      )
      .join(''),
    Array.from({ length: 10 }, (_, i) => {
      const colors = [P.saffron, P.coral, P.turquoise, P.creamLight, TILE_HEX.aubergine];
      const x = 16 + (i % 5) * 18;
      const y = 166 + Math.floor(i / 5) * 12;
      return (
        circle(x, y, 7, P.sandDark) + circle(x, y, 5, colors[(i * 3) % colors.length] ?? P.saffron)
      );
    }).join(''),
    rect(140, 160, 40, 24, P.creamLight, stroke()) +
      horseshoeArch(160, 182, 18, 20, P.cobalt) +
      Array.from({ length: 4 }, (_, i) =>
        rect(146 + i * 7.5, 176, 5, 5, i % 2 === 0 ? P.green : P.saffron),
      ).join('') +
      rect(138, 182, 44, 4, P.turquoise),
    tagine(206, 184, P.coral) +
      tagine(226, 184, P.cobalt) +
      tagine(246, 184, P.green) +
      rect(194, 184, 64, 2.5, P.sandDark),
    birds([
      [60, 40],
      [76, 34],
      [90, 44],
    ]),
  ],
  lisbon: [
    rect(0, 158, W, 32, P.turquoise, 'opacity="0.85"') +
      rect(0, 152, W, 6, P.sandDark) +
      path(
        'M0 170 Q80 165 160 170 T320 170',
        'none',
        `stroke="${P.white}" stroke-width="1.2" opacity="0.6"`,
      ),
    rect(40, 62, 64, 20, P.sand, stroke(1.2)) +
      crenels(40, 62, 64, 7, P.sand) +
      rect(34, 52, 14, 30, P.sand, stroke()) +
      crenels(34, 52, 14, 2, P.sand) +
      rect(96, 52, 14, 30, P.sand, stroke()) +
      crenels(96, 52, 14, 2, P.sand) +
      path('M68 62 v-12', 'none', `stroke="${P.navy}" stroke-width="1.2"`) +
      path('M68 50 l10 3 l-10 3 Z', P.coral),
    pastelHouse(14, 152, 22, 34, P.saffron) +
      pastelHouse(38, 152, 20, 42, P.creamLight) +
      pastelHouse(60, 152, 24, 30, P.coral) +
      pastelHouse(86, 152, 20, 46, P.creamDeep) +
      pastelHouse(26, 116, 22, 18, P.creamLight) +
      pastelHouse(52, 108, 18, 18, P.saffron) +
      pastelHouse(108, 152, 26, 36, P.turquoise),
    rect(146, 78, 16, 74, P.creamLight, stroke(1.2)) +
      crenels(146, 78, 16, 2, P.creamLight) +
      rect(186, 78, 16, 74, P.creamLight, stroke(1.2)) +
      crenels(186, 78, 16, 2, P.creamLight) +
      rect(162, 96, 24, 56, P.creamLight, stroke(1.2)) +
      circle(174, 108, 6, P.cobalt) +
      circle(174, 108, 3, P.white) +
      archWindow(168, 128, 12, 24),
    rect(208, 102, 40, 50, P.white, stroke(1.2)) +
      talaveraPanel(210, 104, 7, 4) +
      [214, 228].map((x) => rect(x, 128, 8, 12, P.navy)).join('') +
      rect(206, 98, 44, 4, P.coral),
    rect(268, 92, 30, 66, P.creamLight, stroke(1.2)) +
      crenels(268, 92, 30, 4, P.creamLight) +
      rect(264, 116, 38, 6, P.creamDeep) +
      [264, 296]
        .map(
          (x) =>
            rect(x, 106, 6, 10, P.creamLight, stroke()) +
            path(`M${x} 106 L${x + 3} 100 L${x + 6} 106 Z`, P.creamDeep),
        )
        .join('') +
      rect(276, 70, 14, 22, P.creamLight, stroke()) +
      crenels(276, 70, 14, 2, P.creamLight) +
      archWindow(279, 130, 8, 16),
    rect(110, 136, 54, 16, P.saffron, stroke(0.8)) +
      rect(110, 133, 54, 4, P.white) +
      [116, 128, 140, 152].map((x) => rect(x, 139, 8, 6, P.navy)).join('') +
      circle(122, 153, 2.4, P.navy) +
      circle(152, 153, 2.4, P.navy) +
      path('M130 133 l8 -10 l8 0', 'none', `stroke="${P.navy}" stroke-width="1"`),
    rect(36, 92, 2, 22, P.navy) +
      circle(37, 92, 3, P.saffron) +
      path('M38 100 Q60 106 82 98', 'none', `stroke="${P.navy}" stroke-width="0.6"`) +
      [46, 56, 66, 74]
        .map((x, i) => rect(x, 101, 5, 6, [P.coral, P.cobalt, P.white, P.saffron][i] ?? P.coral))
        .join(''),
    path('M170 168 Q178 180 196 180 H222 Q236 178 240 166 Z', P.sandDark) +
      rect(205, 146, 2, 22, P.navy) +
      rect(185, 150, 2, 18, P.navy) +
      path('M193 148 H219 Q221 157 218 165 H196 Q192 157 193 148 Z', P.creamLight, stroke(0.6)) +
      path('M206 151 V162 M200 156.5 H212', 'none', `stroke="${P.coral}" stroke-width="2"`) +
      path('M176 152 H184 V165 H178 Z', P.creamLight, stroke(0.6)),
    birds([
      [190, 34],
      [206, 42],
      [220, 32],
    ]),
    path('M18 176 H54 L48 184 H24 Z', P.coral) + rect(35, 168, 1.5, 8, P.navy),
    rect(255, 126, 4, 26, P.sandDark) +
      circle(257, 120, 10, TILE_HEX.aubergine, 'opacity="0.85"') +
      circle(249, 126, 6, TILE_HEX.aubergine, 'opacity="0.7"') +
      circle(264, 127, 6, TILE_HEX.aubergine, 'opacity="0.7"'),
  ],
  puebla: [
    rect(6, 136, 308, 22, P.sand, stroke(1.2)) +
      Array.from({ length: 12 }, (_, i) => archWindow(14 + i * 25, 142, 14, 16, P.creamDeep)).join(
        '',
      ),
    pastelHouse(10, 136, 28, 38, P.coral) +
      pastelHouse(40, 136, 26, 46, P.saffron) +
      pastelHouse(68, 136, 30, 34, P.turquoise) +
      talaveraPanel(14, 116, 4, 2) +
      talaveraPanel(44, 106, 3, 3) +
      talaveraPanel(74, 118, 4, 2),
    rect(122, 72, 76, 64, P.creamLight, stroke(1.2)) +
      path('M122 72 L160 58 L198 72 Z', P.creamDeep, stroke()) +
      archWindow(152, 106, 16, 30) +
      circle(160, 86, 6, P.cobalt) +
      circle(160, 86, 3, P.white),
    bellTower(108, 136, 16, 74) + bellTower(196, 136, 16, 74),
    rect(236, 100, 40, 36, P.creamLight, stroke(1.2)) +
      talaveraDome(256, 100, 16) +
      archWindow(251, 116, 10, 20),
    rect(152, 124, 16, 12, P.creamDeep, stroke()) +
      circle(160, 120, 5, P.turquoise) +
      rect(159, 110, 2, 8, P.creamDeep),
    [292, 306]
      .map((x, i) => {
        const h = 30 + i * 8;
        return (
          path(`M${x - 4} 158 V${158 - h} Q${x} ${154 - h} ${x + 4} ${158 - h} V158 Z`, P.green) +
          path(
            `M${x - 4} ${150 - h / 2} H${x - 10} V${142 - h / 2} M${x + 4} ${146 - h / 2} H${x + 10} V${136 - h / 2}`,
            'none',
            `stroke="${P.green}" stroke-width="4" stroke-linecap="round"`,
          )
        );
      })
      .join(''),
    path('M4 68 Q80 84 160 70 T316 68', 'none', `stroke="${P.navy}" stroke-width="0.7"`) +
      Array.from({ length: 13 }, (_, i) => {
        const x = 12 + i * 24;
        const y = 70 + Math.sin((i / 12) * Math.PI * 2) * 6 + (i % 2) * 2;
        const color =
          [P.coral, P.saffron, P.turquoise, TILE_HEX.aubergine, P.green][i % 5] ?? P.coral;
        return path(`M${x} ${y} h10 v9 l-2.5 -2 l-2.5 2 l-2.5 -2 l-2.5 2 Z`, color);
      }).join(''),
    [26, 48, 70]
      .map((x, i) => {
        const c = i === 1 ? P.saffron : P.cobalt;
        return (
          path(
            `M${x - 8} 180 Q${x - 10} 168 ${x - 5} 164 H${x + 5} Q${x + 10} 168 ${x + 8} 180 Z`,
            P.white,
            stroke(0.8),
          ) +
          path(`M${x - 6} 172 H${x + 6}`, 'none', `stroke="${c}" stroke-width="2.4"`) +
          circle(x, 168, 1.6, c)
        );
      })
      .join('') + rect(10, 180, 76, 3, P.sandDark),
    Array.from({ length: 7 }, (_, i) => {
      const x = 214 + i * 8;
      const y = 176 - (i % 2) * 4;
      return (
        path(`M${x} 186 V${y}`, 'none', `stroke="${P.green}" stroke-width="1.2"`) +
        circle(x, y, 3.6, i % 3 === 0 ? P.coral : P.saffron)
      );
    }).join(''),
    path('M140 40 q6 -4 10 0 l8 -3 l-6 5 q-2 5 -8 4 l-6 4 l2 -6 Z', P.turquoise) +
      path('M158 37 l7 -1', 'none', `stroke="${P.navy}" stroke-width="0.8"`),
    birds([
      [40, 40],
      [54, 34],
      [68, 44],
    ]),
  ],
  kyoto: [
    rect(0, 150, W, 8, P.sandDark, 'opacity="0.6"') +
      [226, 250, 274]
        .map((x) => path(`M${x} 176 q8 -4 16 0 q-8 4 -16 0 Z`, P.creamDeep, stroke(0.6)))
        .join(''),
    rect(48, 108, 92, 42, P.creamLight, stroke(1.2)) +
      Array.from({ length: 8 }, (_, i) => rect(52 + i * 11, 112, 2, 38, P.coral)).join('') +
      path('M36 110 Q60 104 66 92 H122 Q128 104 152 110 Z', P.navy) +
      path('M60 92 Q80 82 94 78 Q108 82 128 92 Z', P.navy) +
      Array.from({ length: 6 }, (_, i) => rect(56 + i * 16, 150, 3, 8, P.sandDark)).join(''),
    [0, 1, 2, 3, 4]
      .map((i) => {
        const y = 140 - i * 22;
        const w = 38 - i * 4;
        return (
          rect(250 - w / 2 + 4, y, w - 8, 16, P.creamLight, stroke(0.8)) +
          rect(250 - w / 2 + 6, y + 2, 2, 14, P.coral) +
          rect(250 + w / 2 - 8, y + 2, 2, 14, P.coral) +
          pagodaRoof(250, y, w)
        );
      })
      .join('') +
      rect(249, 26, 2, 22, P.saffron) +
      [30, 36, 42].map((y) => rect(246, y, 8, 1.5, P.saffron)).join('') +
      rect(240, 156, 20, 2, P.sandDark),
    rect(170, 112, 5, 46, P.coral) +
      rect(205, 112, 5, 46, P.coral) +
      rect(164, 112, 52, 5, P.coral) +
      path('M158 104 Q190 100 222 104 L220 109 H160 Z', P.navy) +
      rect(186, 117, 8, 6, P.navy),
    rect(22, 120, 4, 38, P.sandDark) +
      [
        [24, 104, 14],
        [12, 112, 9],
        [36, 112, 10],
        [24, 116, 8],
      ]
        .map(([x, y, r]) =>
          circle(
            x ?? 0,
            y ?? 0,
            r ?? 0,
            P.white,
            `stroke="${P.coral}" stroke-width="0.6" opacity="0.95"`,
          ),
        )
        .join('') +
      Array.from({ length: 9 }, (_, i) =>
        circle(2 + ((i * 7) % 26), 100 + ((i * 5) % 20), 1.4, P.coral),
      ).join(''),
    Array.from({ length: 6 }, (_, i) => {
      const x = 290 + i * 5;
      return (
        rect(x, 66 + (i % 3) * 6, 2.4, 92 - (i % 3) * 6, P.green) +
        Array.from({ length: 4 }, (_, k) =>
          rect(x - 0.5, 80 + k * 18 + (i % 2) * 6, 3.4, 1, P.sandDark),
        ).join('') +
        path(
          `M${x + 1} ${70 + (i % 3) * 6} q6 -2 8 2`,
          'none',
          `stroke="${P.green}" stroke-width="1.4"`,
        )
      );
    }).join(''),
    rect(150, 128, 16, 22, P.creamLight, stroke()) +
      Array.from({ length: 3 }, (_, i) => rect(152 + i * 5, 130, 1.2, 18, P.sandDark)).join('') +
      path('M144 130 L158 120 L172 130 Z', P.navy) +
      rect(156, 136, 4, 6, P.coral),
    path(
      'M50 178 Q60 164 110 164 Q160 164 172 178 Q140 188 100 188 Q62 188 50 178 Z',
      P.turquoise,
      'opacity="0.85"',
    ),
    path('M70 174 Q110 148 150 174', 'none', `stroke="${P.coral}" stroke-width="4"`) +
      path('M70 170 Q110 144 150 170', 'none', `stroke="${P.coral}" stroke-width="1.2"`) +
      [84, 98, 112, 126, 138]
        .map((x) =>
          path(
            `M${x} ${174 - Math.sin(((x - 70) / 80) * Math.PI) * 22} v-5`,
            'none',
            `stroke="${P.coral}" stroke-width="1.2"`,
          ),
        )
        .join(''),
    rect(202, 172, 14, 4, P.creamDeep, stroke(0.6)) +
      rect(206, 160, 6, 12, P.creamDeep, stroke(0.6)) +
      rect(201, 154, 16, 6, P.creamDeep, stroke(0.6)) +
      rect(205, 155.5, 8, 3, P.saffron) +
      path('M199 154 L209 146 L219 154 Z', P.creamDeep, stroke(0.6)),
    [
      [86, 182, P.coral],
      [132, 180, P.saffron],
    ]
      .map(([x, y, c]) =>
        path(`M${x} ${y} q6 -4 12 0 q-6 4 -12 0 Z M${Number(x) + 12} ${y} l4 -3 v6 Z`, String(c)),
      )
      .join(''),
    birds([
      [110, 36],
      [126, 30],
      [140, 40],
    ]),
  ],
};
