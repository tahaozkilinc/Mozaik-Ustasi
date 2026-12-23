import { mix, PALETTE as P, TILE_HEX } from '../theme';
import { birds, circle, cypress, GROUND, H, path, rect, shade, W, WATER } from './cityParts';

/**
 * Three river and mountain cities: Cairo on the Nile, Isfahan on the Zayandeh, and Cusco
 * high in the Andes. Twelve pieces each, drawn back to front; the last ones stand in the
 * foreground or the sky, so a later piece never hides an earlier one.
 */
export type RiverCity = 'cairo' | 'isfahan' | 'cusco';

const stroke = (width = 1): string => `stroke="${P.sandDark}" stroke-width="${width}"`;
const LIMESTONE = mix(P.sand, P.creamLight, 0.35);
const LIMESTONE_SHADE = mix(P.sand, P.sandDark, 0.55);
const MUD = mix(P.sandDark, P.coral, 0.18);
const ANDESITE = mix(P.sandDark, P.navy, 0.18);
const ROOF = mix(P.coral, P.sandDark, 0.35);
const GOLD = mix(P.saffron, P.creamLight, 0.12);

function pyramid(cx: number, base: number, half: number, height: number): string {
  const apex = base - height;
  const courses = Array.from({ length: 6 }, (_, i) => {
    const y = base - ((i + 1) * height) / 7;
    const w = half * (1 - (i + 1) / 7);
    return path(
      `M${cx - w} ${y} H${cx + w}`,
      'none',
      `stroke="${P.sandDark}" stroke-width="0.5" opacity="0.5"`,
    );
  }).join('');
  return (
    path(`M${cx - half} ${base} L${cx} ${apex} L${cx + half} ${base} Z`, LIMESTONE, stroke(0.9)) +
    // The side turned from the sun, which always stands to the upper right.
    path(
      `M${cx - half} ${base} L${cx} ${apex} L${cx - half * 0.12} ${base} Z`,
      P.navy,
      'opacity="0.16"',
    ) +
    courses +
    path(`M${cx} ${apex} l-${half * 0.08} ${height * 0.08} h${half * 0.16} Z`, GOLD)
  );
}

function palm(x: number, base: number, height: number, lean = 3): string {
  const top = base - height;
  return (
    path(
      `M${x} ${base} Q${x + lean} ${base - height / 2} ${x + lean / 3} ${top}`,
      'none',
      `stroke="${MUD}" stroke-width="2.4"`,
    ) +
    [-160, -120, -80, -40, 0, 30]
      .map((deg) => {
        const a = (deg * Math.PI) / 180;
        const tx = x + lean / 3;
        return path(
          `M${tx} ${top} Q${tx + Math.cos(a) * 9} ${top + Math.sin(a) * 9 - 4} ${tx + Math.cos(a) * 15} ${top + Math.sin(a) * 6 + 6}`,
          'none',
          `stroke="${P.green}" stroke-width="2.4" stroke-linecap="round"`,
        );
      })
      .join('') +
    circle(x + lean / 3 + 1.5, top + 3, 1.6, P.saffron)
  );
}

/** Ottoman pencil minaret, as on Cairo's citadel mosque. */
function pencilMinaret(x: number, base: number, height: number): string {
  const w = 5;
  return (
    rect(x, base - height, w, height, LIMESTONE, stroke(0.6)) +
    rect(x - 1.4, base - height * 0.55, w + 2.8, 2, LIMESTONE_SHADE) +
    rect(x - 1.4, base - height * 0.85, w + 2.8, 2, LIMESTONE_SHADE) +
    path(
      `M${x - 0.5} ${base - height} L${x + w / 2} ${base - height - 15} L${x + w + 0.5} ${base - height} Z`,
      P.navy,
      'opacity="0.78"',
    )
  );
}

/** Persian onion dome on a tall drum, tiled in cobalt and turquoise. */
function persianDome(cx: number, base: number, r: number, fill: string, pattern: string): string {
  const drum = base - r * 0.7;
  const top = drum - r * 1.5;
  const body =
    `M${cx - r} ${drum} C${cx - r * 1.25} ${drum - r * 0.9} ${cx - r * 0.35} ${top + r * 0.35} ${cx} ${top} ` +
    `C${cx + r * 0.35} ${top + r * 0.35} ${cx + r * 1.25} ${drum - r * 0.9} ${cx + r} ${drum} Z`;
  return (
    rect(cx - r * 0.92, drum, r * 1.84, r * 0.7, fill, stroke(0.7)) +
    Array.from({ length: 5 }, (_, i) =>
      path(
        `M${cx - r * 0.6 + i * r * 0.3} ${base - r * 0.08} V${drum + r * 0.28} a${r * 0.08} ${r * 0.08} 0 0 1 ${r * 0.16} 0 V${base - r * 0.08} Z`,
        P.navy,
        'opacity="0.55"',
      ),
    ).join('') +
    path(body, fill) +
    // Arabesque tendrils on the glaze.
    [-0.45, 0, 0.45]
      .map((k) =>
        path(
          `M${cx + k * r} ${drum - 1} Q${cx + k * r * 1.15} ${drum - r * 0.8} ${cx + k * r * 0.25} ${top + r * 0.45}`,
          'none',
          `stroke="${pattern}" stroke-width="${Math.max(0.6, r * 0.07)}" opacity="0.75"`,
        ),
      )
      .join('') +
    circle(cx - r * 0.3, drum - r * 0.55, r * 0.1, pattern, 'opacity="0.7"') +
    circle(cx + r * 0.3, drum - r * 0.55, r * 0.1, pattern, 'opacity="0.7"') +
    path(
      `M${cx - r} ${drum} C${cx - r * 1.25} ${drum - r * 0.9} ${cx - r * 0.35} ${top + r * 0.35} ${cx} ${top} V${drum} Z`,
      P.navy,
      'opacity="0.13"',
    ) +
    path(
      `M${cx + r * 0.2} ${top + r * 0.5} Q${cx + r * 0.8} ${drum - r * 0.9} ${cx + r * 0.7} ${drum - r * 0.3}`,
      'none',
      `stroke="${P.white}" stroke-width="${Math.max(0.8, r * 0.1)}" stroke-linecap="round" opacity="0.45"`,
    ) +
    rect(cx - 0.7, top - 7, 1.4, 7, GOLD) +
    circle(cx, top - 3.5, 1.5, GOLD)
  );
}

/** A Safavid pointed arch (four-centred), used for arcades and portals. */
function persianArch(
  cx: number,
  base: number,
  w: number,
  h: number,
  fill: string,
  extra = '',
): string {
  const r = w / 2;
  const spring = base - h + w * 0.55;
  return path(
    `M${cx - r} ${base} V${spring} Q${cx - r} ${base - h + w * 0.1} ${cx} ${base - h} ` +
      `Q${cx + r} ${base - h + w * 0.1} ${cx + r} ${spring} V${base} Z`,
    fill,
    extra,
  );
}

function slenderMinaret(x: number, base: number, height: number): string {
  const w = 7;
  return (
    rect(x, base - height, w, height, P.cobalt, stroke(0.6)) +
    [0.2, 0.4, 0.6, 0.8]
      .map((k) =>
        path(
          `M${x} ${base - height * k} l${w} -3`,
          'none',
          `stroke="${P.turquoise}" stroke-width="1.6"`,
        ),
      )
      .join('') +
    rect(x - 2.5, base - height - 3, w + 5, 4, LIMESTONE, stroke(0.5)) +
    rect(x + 0.6, base - height - 11, w - 1.2, 8, P.turquoise) +
    path(
      `M${x} ${base - height - 11} Q${x + w / 2} ${base - height - 19} ${x + w} ${base - height - 11} Z`,
      P.turquoise,
    ) +
    rect(x + w / 2 - 0.5, base - height - 23, 1, 5, GOLD)
  );
}

/** Fitted Inca masonry: rounded polygonal blocks with dark joints. */
function incaWall(x: number, top: number, w: number, h: number): string {
  const rows = Math.max(2, Math.round(h / 8));
  const rowH = h / rows;
  const stones = Array.from({ length: rows }, (_, r) => {
    const widths = [11, 8, 13, 9, 12, 7, 10];
    let cx = x - (r % 2) * 5;
    const out: string[] = [];
    let i = r;
    while (cx < x + w) {
      const sw = widths[i % widths.length] ?? 10;
      const left = Math.max(x, cx);
      const right = Math.min(x + w, cx + sw);
      if (right - left > 2) {
        out.push(
          `<rect x="${left + 0.4}" y="${top + r * rowH + 0.4}" width="${right - left - 0.8}" height="${rowH - 0.8}" rx="2" fill="${ANDESITE}" stroke="${mix(ANDESITE, P.navy, 0.45)}" stroke-width="0.6"/>`,
        );
      }
      cx += sw;
      i++;
    }
    return out.join('');
  }).join('');
  return stones;
}

/** A trapezoidal Inca doorway or niche. */
function trapezoid(cx: number, base: number, w: number, h: number, fill: string): string {
  return path(
    `M${cx - w / 2} ${base} L${cx - w * 0.36} ${base - h} H${cx + w * 0.36} L${cx + w / 2} ${base} Z`,
    fill,
  );
}

function colonialHouse(x: number, w: number, top: number, wall: string): string {
  return (
    rect(x, top, w, GROUND - top, wall, stroke(0.8)) +
    path(`M${x - 2} ${top} L${x + w / 2} ${top - 8} L${x + w + 2} ${top} Z`, ROOF) +
    path(
      `M${x - 2} ${top} H${x + w + 2}`,
      'none',
      `stroke="${mix(ROOF, P.navy, 0.3)}" stroke-width="1"`,
    ) +
    // A carved wooden balcony, painted Cusco blue.
    rect(x + w * 0.18, top + 6, w * 0.64, 9, P.cobalt) +
    Array.from({ length: 5 }, (_, i) =>
      rect(x + w * 0.2 + (i * w * 0.6) / 5, top + 7.5, 1, 6, P.creamLight, 'opacity="0.8"'),
    ).join('') +
    rect(x + w * 0.16, top + 15, w * 0.68, 1.4, mix(P.cobalt, P.navy, 0.4)) +
    rect(x + w * 0.38, GROUND - 11, w * 0.24, 11, mix(P.sandDark, P.navy, 0.35)) +
    shade(x + 0.5, top + 0.5, w * 0.18, GROUND - top - 1)
  );
}

function llama(x: number, base: number, coat: string, blanket: string): string {
  return (
    path(
      `M${x} ${base} V${base - 8} Q${x - 1} ${base - 14} ${x + 4} ${base - 15} H${x + 15} ` +
        `Q${x + 17} ${base - 15} ${x + 17} ${base - 19} V${base - 28} Q${x + 17} ${base - 31} ${x + 20} ${base - 31} ` +
        `Q${x + 24} ${base - 30} ${x + 24} ${base - 27} H${x + 21} V${base - 13} Q${x + 21} ${base - 10} ${x + 19} ${base - 9} ` +
        `V${base} H${x + 16.5} V${base - 8} H${x + 4} V${base} Z`,
      coat,
      stroke(0.6),
    ) +
    path(
      `M${x + 18} ${base - 31} l0.5 -4 l1.6 3.4 Z M${x + 20.5} ${base - 31} l1 -4 l1 3.6 Z`,
      coat,
    ) +
    circle(x + 21, base - 28.5, 0.7, P.navy) +
    rect(x + 5, base - 15.5, 9, 5, blanket) +
    rect(x + 5, base - 12, 9, 1.2, P.saffron) +
    rect(x + 16.5, base - 22, 4.5, 1.6, P.coral)
  );
}

function camel(x: number, base: number): string {
  const coat = mix(P.sandDark, P.saffron, 0.3);
  return (
    path(
      `M${x} ${base - 14} Q${x + 2} ${base - 22} ${x + 8} ${base - 20} Q${x + 12} ${base - 28} ${x + 17} ${base - 21} ` +
        `Q${x + 22} ${base - 21} ${x + 26} ${base - 24} L${x + 30} ${base - 32} Q${x + 34} ${base - 34} ${x + 36} ${base - 31} ` +
        `L${x + 33} ${base - 28} L${x + 29} ${base - 17} Q${x + 27} ${base - 13} ${x + 24} ${base - 13} ` +
        `L${x + 25} ${base} H${x + 22.5} L${x + 21} ${base - 12} H${x + 7} L${x + 6} ${base} H${x + 3.5} L${x + 3} ${base - 12} Q${x} ${base - 12} ${x} ${base - 14} Z`,
      coat,
      stroke(0.7),
    ) +
    circle(x + 33, base - 31, 0.7, P.navy) +
    // Saddle blanket with tassels.
    path(
      `M${x + 5} ${base - 21} Q${x + 12} ${base - 26} ${x + 19} ${base - 21} L${x + 18} ${base - 15} H${x + 6} Z`,
      P.coral,
    ) +
    [7, 10, 13, 16].map((dx) => rect(x + dx, base - 15, 0.9, 3, P.saffron)).join('')
  );
}

function felucca(x: number, y: number): string {
  return (
    path(
      `M${x} ${y} Q${x + 14} ${y + 6} ${x + 30} ${y} L${x + 27} ${y + 4} H${x + 4} Z`,
      MUD,
      stroke(0.6),
    ) +
    path(`M${x + 12} ${y} L${x + 4} ${y - 30} L${x + 30} ${y - 4} Z`, P.creamLight, stroke(0.6)) +
    path(`M${x + 3} ${y - 31} L${x + 31} ${y - 3}`, 'none', `stroke="${P.navy}" stroke-width="1"`) +
    rect(x + 11.4, y - 14, 1.2, 14, P.navy)
  );
}

const GROUND_STRIP = rect(0, GROUND, W, H - GROUND, P.sand, 'opacity="0.55"');

/** Rivers the pieces float on; kept when the page paints its own land behind the city. */
export const RIVER_FRONT: Readonly<Partial<Record<RiverCity, string>>> = {
  cairo: path(
    `M0 178 Q80 174 160 177 T320 175 V${H} H0 Z`,
    mix(P.turquoise, P.cobalt, 0.35),
    WATER,
  ),
  isfahan:
    path(`M0 176 Q80 172 160 175 T320 173 V${H} H0 Z`, mix(P.turquoise, P.cobalt, 0.25), WATER) +
    // The near bank, where the tea seller and the carpet frame stand.
    path(`M0 186 Q80 183 160 185 T320 184 V${H} H0 Z`, mix(P.sand, P.creamDeep, 0.4)),
};

export const RIVER_BACKDROPS: Record<RiverCity, string> = {
  cairo:
    // Dunes of the western desert, then the green Nile bank and the river itself.
    path(
      'M0 128 Q60 112 120 122 T230 116 T320 124 V150 H0 Z',
      mix(P.creamDeep, P.saffron, 0.18),
      'opacity="0.85"',
    ) +
    path(`M0 140 Q90 130 170 138 T320 134 V${GROUND} H0 Z`, P.creamDeep) +
    GROUND_STRIP +
    (RIVER_FRONT.cairo ?? ''),
  isfahan:
    // The bare Zagros with Mount Sofeh, then the town's poplars and the Zayandeh river.
    path(
      'M0 112 L36 96 L58 104 L96 74 L128 92 L150 86 L184 100 L220 82 L262 98 L292 88 L320 96 V150 H0 Z',
      mix(P.creamDeep, P.coral, 0.12),
      'opacity="0.8"',
    ) +
    path('M96 74 L104 80 L110 78 L116 84 L128 92 L100 86 Z', P.creamLight, 'opacity="0.7"') +
    path(`M0 132 Q80 122 160 128 T320 126 V${GROUND} H0 Z`, P.creamDeep) +
    GROUND_STRIP +
    (RIVER_FRONT.isfahan ?? ''),
  cusco:
    // Snow peaks of the Andes behind green slopes; the town sits in its bowl of hills.
    path(
      'M0 104 L30 70 L52 86 L84 46 L112 78 L140 66 L176 88 L212 52 L240 72 L270 58 L320 90 V150 H0 Z',
      mix(P.creamDeep, P.cobalt, 0.1),
      'opacity="0.85"',
    ) +
    path(
      'M84 46 L92 56 L98 54 L104 62 L112 78 L100 68 L92 70 Z M212 52 L220 62 L226 60 L232 68 L240 72 L228 70 L220 72 Z M30 70 L36 80 L42 78 L52 86 L40 84 Z',
      P.white,
      'opacity="0.85"',
    ) +
    path(
      `M0 126 Q60 106 130 120 T250 112 T320 122 V${GROUND} H0 Z`,
      mix(P.creamDeep, P.green, 0.22),
    ) +
    GROUND_STRIP,
};

export const RIVER_PIECES: Record<RiverCity, readonly string[]> = {
  cairo: [
    // The great pyramid and its two companions.
    pyramid(70, 150, 52, 74),
    pyramid(132, 150, 30, 44) + pyramid(16, 150, 22, 30),
    // The Sphinx guarding the plateau.
    path(
      'M150 150 V140 Q150 134 158 134 H186 Q188 126 194 124 Q202 122 204 130 L206 138 Q210 140 212 150 Z',
      LIMESTONE,
      stroke(0.8),
    ) +
      path('M192 124 L190 140 H200 L206 130 Q202 120 192 124 Z', mix(P.saffron, LIMESTONE, 0.4)) +
      [0, 3, 6]
        .map((d) =>
          path(
            `M${192 + d * 0.4} ${126 + d} H${202 - d * 0.3}`,
            'none',
            `stroke="${P.cobalt}" stroke-width="1" opacity="0.6"`,
          ),
        )
        .join('') +
      circle(200, 130, 0.8, P.navy) +
      path('M154 146 H186', 'none', `stroke="${P.sandDark}" stroke-width="0.8"`),
    // The citadel mosque on its hill: a cascade of domes and two pencil minarets.
    path('M226 150 Q236 126 270 124 Q304 126 314 150 Z', mix(P.creamDeep, P.sandDark, 0.25)) +
      rect(238, 106, 64, 22, LIMESTONE, stroke(0.8)) +
      path('M248 106 A22 20 0 0 1 292 106 Z', mix(P.sand, P.navy, 0.12)) +
      path(
        'M254 106 A6 5 0 0 1 266 106 Z M276 106 A6 5 0 0 1 288 106 Z',
        mix(P.sand, P.navy, 0.2),
      ) +
      rect(269.3, 79, 1.4, 7, GOLD) +
      pencilMinaret(232, 128, 58) +
      pencilMinaret(303, 128, 58),
    // An obelisk covered in carved signs.
    path(
      'M120 158 L122 92 L126 86 L130 92 L132 158 Z',
      mix(P.coral, LIMESTONE, 0.55),
      stroke(0.7),
    ) +
      path('M122 92 L126 86 L130 92 Z', GOLD) +
      Array.from({ length: 7 }, (_, i) =>
        [
          circle(126, 100 + i * 8, 1.1, P.navy, 'opacity="0.55"'),
          rect(124.5, 103 + i * 8, 3, 0.8, P.navy, 'opacity="0.45"'),
        ].join(''),
      ).join(''),
    // A temple pylon with lotus columns.
    path('M168 158 V122 L176 116 H222 L230 122 V158 Z', LIMESTONE, stroke(0.9)) +
      rect(172, 116, 54, 4, P.cobalt) +
      rect(172, 120, 54, 1.4, P.saffron) +
      circle(199, 126, 4, GOLD) +
      path(
        'M190 126 Q194 121 199 126 Q204 121 208 126',
        'none',
        `stroke="${P.coral}" stroke-width="1.4"`,
      ) +
      [176, 188, 210, 222]
        .map(
          (x) =>
            rect(x - 2.5, 132, 5, 26, P.creamLight, stroke(0.6)) +
            path(`M${x - 4} 132 Q${x} 126 ${x + 4} 132 Z`, P.green) +
            rect(x - 2.5, 140, 5, 1, P.cobalt, 'opacity="0.6"'),
        )
        .join('') +
      rect(194, 136, 10, 22, P.navy, 'opacity="0.7"'),
    // An old Cairo house with a latticed wooden bay (mashrabiya).
    rect(18, 114, 40, 44, P.creamLight, stroke(0.8)) +
      rect(16, 112, 44, 3, LIMESTONE_SHADE) +
      rect(26, 122, 22, 18, MUD, stroke(0.6)) +
      Array.from({ length: 4 }, (_, r) =>
        Array.from({ length: 6 }, (_, c) =>
          circle(28.5 + c * 3.4, 125 + r * 4, 0.9, P.creamLight, 'opacity="0.85"'),
        ).join(''),
      ).join('') +
      rect(25, 140, 24, 2, mix(MUD, P.navy, 0.3)) +
      path('M34 158 V150 A4 4 0 0 1 42 150 V158 Z', P.navy) +
      shade(18.5, 114.5, 8, 43),
    // Date palms along the bank.
    palm(98, 160, 40, 4) + palm(150, 160, 34, -3) + palm(312, 162, 44, -4),
    // A brass lantern stall in the bazaar.
    rect(232, 160, 40, 16, P.creamLight, stroke(0.6)) +
      Array.from({ length: 5 }, (_, k) =>
        path(
          `M${230 + k * 9} 160 L${233 + k * 9} 152 H${241 + k * 9} L${238 + k * 9} 160 Z`,
          k % 2 === 0 ? P.turquoise : P.creamLight,
        ),
      ).join('') +
      [240, 252, 264]
        .map(
          (x, i) =>
            path(
              `M${x - 3} 166 L${x} 162 L${x + 3} 166 L${x + 2} 172 H${x - 2} Z`,
              [GOLD, P.coral, P.cobalt][i] ?? GOLD,
              stroke(0.4),
            ) + circle(x, 168, 1, P.creamLight, 'opacity="0.9"'),
        )
        .join(''),
    // A camel and its saddle blanket.
    camel(178, 175),
    // A felucca on the Nile.
    felucca(60, 182) + felucca(270, 184),
    // Ibises crossing the sky.
    birds([
      [150, 34],
      [164, 28],
      [178, 38],
    ]) +
      birds([
        [40, 46],
        [52, 40],
      ]),
  ],
  isfahan: [
    // The two-storey arcade around the great square.
    rect(10, 128, 300, 30, LIMESTONE, stroke(1)) +
      rect(10, 126, 300, 3, MUD) +
      Array.from(
        { length: 15 },
        (_, i) =>
          persianArch(20 + i * 20, 141, 11, 11, P.navy, 'opacity="0.55"') +
          persianArch(20 + i * 20, 158, 12, 13, P.navy, 'opacity="0.72"'),
      ).join(''),
    // The great blue dome of the Shah mosque.
    persianDome(224, 128, 24, P.turquoise, P.creamLight),
    // Its portal flanked by two minarets.
    rect(166, 84, 34, 44, P.cobalt, stroke(0.8)) +
      rect(168, 86, 30, 2, GOLD) +
      persianArch(183, 128, 22, 38, P.turquoise) +
      persianArch(183, 128, 16, 32, P.navy, 'opacity="0.85"') +
      Array.from({ length: 3 }, (_, r) =>
        Array.from({ length: 3 }, (_, c) =>
          circle(178 + c * 5, 104 + r * 5, 1, GOLD, 'opacity="0.75"'),
        ).join(''),
      ).join('') +
      slenderMinaret(158, 128, 62) +
      slenderMinaret(201, 128, 62),
    // The cream dome of the Sheikh Lotfollah mosque, with no minaret.
    rect(56, 110, 44, 18, LIMESTONE, stroke(0.8)) +
      persianDome(78, 112, 15, mix(P.sand, P.coral, 0.25), P.cobalt),
    // Ali Qapu palace, with its high columned porch.
    rect(110, 92, 40, 36, MUD, stroke(0.8)) +
      rect(108, 88, 44, 4, mix(MUD, P.navy, 0.25)) +
      [114, 122, 130, 138, 146].map((x) => rect(x - 0.8, 92, 1.6, 14, P.creamLight)).join('') +
      rect(110, 106, 40, 2, LIMESTONE) +
      [118, 130, 142].map((x) => persianArch(x, 126, 7, 14, P.navy, 'opacity="0.6"')).join('') +
      shade(110.5, 92.5, 8, 35),
    // A round pigeon tower out in the fields.
    rect(276, 96, 22, 32, mix(P.creamDeep, P.sandDark, 0.25), stroke(0.8)) +
      path('M274 96 Q287 84 300 96 Z', mix(P.creamDeep, P.sandDark, 0.35)) +
      Array.from({ length: 3 }, (_, r) =>
        Array.from({ length: 4 }, (_, c) =>
          rect(279 + c * 4.6, 101 + r * 7, 1.6, 2.6, P.navy, 'opacity="0.55"'),
        ).join(''),
      ).join('') +
      shade(276.5, 96.5, 6, 31),
    // Si-o-se-pol, the bridge of thirty-three arches, over the river.
    rect(0, 158, W, 14, MUD, stroke(0.8)) +
      rect(0, 156, W, 2.4, mix(MUD, P.navy, 0.2)) +
      Array.from(
        { length: 16 },
        (_, i) =>
          path(
            `M${6 + i * 20} 172 V166 A6 6 0 0 1 ${18 + i * 20} 166 V172 Z`,
            P.navy,
            'opacity="0.68"',
          ) +
          path(
            `M${9 + i * 20} 162 V160 A3 3 0 0 1 ${15 + i * 20} 160 V162 Z`,
            P.navy,
            'opacity="0.5"',
          ),
      ).join(''),
    // A garden pavilion of slender wooden columns over its pool.
    rect(20, 136, 34, 4, MUD) +
      [22, 29, 36, 43, 50]
        .map((x) => rect(x, 140, 1.6, 16, mix(P.sandDark, P.creamLight, 0.25)))
        .join('') +
      rect(18, 132, 38, 4, mix(MUD, P.navy, 0.3)) +
      rect(24, 156, 26, 2, mix(P.turquoise, P.creamLight, 0.3)),
    // Cypresses and a plane tree of the Persian garden.
    cypress(8, 156, 30) +
      cypress(64, 156, 24) +
      cypress(258, 152, 22) +
      rect(304, 132, 3, 24, P.sandDark) +
      circle(305, 124, 12, P.green) +
      circle(298, 130, 7, P.green, 'opacity="0.85"'),
    // A carpet seller's frame hung with rugs.
    rect(208, 176, 1.6, 14, P.sandDark) +
      rect(250, 176, 1.6, 14, P.sandDark) +
      rect(206, 174, 48, 2, P.sandDark) +
      [
        [210, P.coral],
        [224, P.cobalt],
        [238, TILE_HEX.aubergine],
      ]
        .map(
          ([x, c]) =>
            rect(Number(x), 176, 12, 14, String(c), stroke(0.4)) +
            rect(
              Number(x) + 1.5,
              177.5,
              9,
              11,
              'none',
              `stroke="${P.creamLight}" stroke-width="0.6"`,
            ) +
            path(`M${Number(x) + 6} 179 l3 4 l-3 4 l-3 -4 Z`, P.saffron),
        )
        .join(''),
    // A tea seller with a samovar.
    rect(100, 180, 30, 10, MUD) +
      path('M108 180 Q106 170 112 168 H118 Q124 170 122 180 Z', GOLD, stroke(0.5)) +
      rect(113, 164, 4, 4, GOLD) +
      path('M122 174 h4 v2 h-3', 'none', `stroke="${P.sandDark}" stroke-width="1"`) +
      [134, 140]
        .map((x) => path(`M${x} 180 h4 l-0.6 -4 h-2.8 Z`, mix(P.coral, P.creamLight, 0.3)))
        .join(''),
    // Doves wheeling over the square.
    birds([
      [120, 40],
      [134, 32],
      [148, 42],
      [262, 50],
    ]),
  ],
  cusco: [
    // Farming terraces climbing the hillside.
    Array.from({ length: 5 }, (_, i) =>
      path(
        `M${0} ${150 - i * 9} Q${50 - i * 4} ${146 - i * 9} ${96 - i * 10} ${150 - i * 9} V${154 - i * 9} H0 Z`,
        mix(P.green, P.creamDeep, 0.25 + i * 0.08),
        `stroke="${mix(ANDESITE, P.creamLight, 0.3)}" stroke-width="0.8"`,
      ),
    ).join(''),
    // A zigzag Inca fortress wall.
    path(
      'M150 150 L160 134 L170 150 L180 134 L190 150 L200 134 L210 150 L220 134 L230 150 Z',
      'none',
    ) +
      incaWall(146, 128, 98, 22) +
      path(
        'M146 128 L156 120 L166 128 L176 120 L186 128 L196 120 L206 128 L216 120 L226 128 L236 120 L244 128 Z',
        ANDESITE,
        stroke(0.6),
      ),
    // The cathedral with its twin bell towers.
    rect(96, 92, 60, 58, mix(ANDESITE, P.creamLight, 0.3), stroke(0.9)) +
      rect(92, 72, 16, 78, mix(ANDESITE, P.creamLight, 0.28), stroke(0.8)) +
      rect(144, 72, 16, 78, mix(ANDESITE, P.creamLight, 0.28), stroke(0.8)) +
      [100, 152]
        .map(
          (cx) =>
            path(`M${cx - 9} 72 Q${cx} 58 ${cx + 9} 72 Z`, mix(ANDESITE, P.creamLight, 0.18)) +
            rect(cx - 0.6, 52, 1.2, 8, P.navy) +
            rect(cx - 2.6, 54, 5.2, 1.2, P.navy) +
            path(`M${cx - 3} 88 V80 A3 3 0 0 1 ${cx + 3} 80 V88 Z`, P.navy),
        )
        .join('') +
      path('M118 150 V122 A8 8 0 0 1 134 122 V150 Z', P.navy) +
      circle(126, 104, 5, P.navy, 'opacity="0.7"') +
      path('M96 92 L126 80 L156 92 Z', mix(ANDESITE, P.creamLight, 0.18)) +
      shade(96.5, 92.5, 8, 57),
    // Colonial houses with blue balconies and red tile roofs.
    colonialHouse(168, 30, 112, P.creamLight) +
      colonialHouse(200, 26, 118, mix(P.creamLight, P.saffron, 0.25)),
    // Qorikancha, the curved wall of the sun temple, with its golden sun.
    path('M246 150 V120 Q272 112 300 120 V150 Z', 'none') +
      incaWall(246, 120, 54, 30) +
      trapezoid(273, 150, 12, 18, P.navy) +
      circle(273, 104, 9, GOLD, stroke(0.6)) +
      Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return path(
          `M${273 + Math.cos(a) * 10} ${104 + Math.sin(a) * 10} L${273 + Math.cos(a) * 14} ${104 + Math.sin(a) * 14}`,
          'none',
          `stroke="${GOLD}" stroke-width="1.6"`,
        );
      }).join('') +
      circle(270, 102, 1, P.navy) +
      circle(276, 102, 1, P.navy) +
      path('M270 107 Q273 109 276 107', 'none', `stroke="${P.navy}" stroke-width="0.8"`),
    // Eucalyptus trees on the slope.
    [
      [70, 126],
      [86, 134],
      [312, 128],
    ]
      .map(
        ([x, y]) =>
          rect(Number(x) - 1, Number(y), 2, 24, P.sandDark) +
          path(
            `M${x} ${Number(y) - 22} Q${Number(x) + 9} ${Number(y) - 8} ${Number(x) + 2} ${Number(y) + 2} Q${Number(x) - 9} ${Number(y) - 6} ${x} ${Number(y) - 22} Z`,
            mix(P.green, P.turquoise, 0.25),
          ),
      )
      .join(''),
    // The fountain in the main square.
    rect(14, 160, 40, 6, mix(ANDESITE, P.creamLight, 0.3), stroke(0.6)) +
      rect(30, 148, 8, 12, mix(ANDESITE, P.creamLight, 0.3)) +
      path('M26 148 Q34 142 42 148 Z', mix(ANDESITE, P.creamLight, 0.2)) +
      path(
        'M34 142 Q30 150 28 158 M34 142 Q38 150 40 158',
        'none',
        `stroke="${mix(P.turquoise, P.creamLight, 0.4)}" stroke-width="1.2"`,
      ) +
      rect(33.4, 136, 1.2, 6, GOLD),
    // A weaver with her finished cloths.
    rect(118, 172, 40, 2, P.sandDark) +
      [
        [120, P.coral],
        [132, P.saffron],
        [144, TILE_HEX.aubergine],
      ]
        .map(
          ([x, c]) =>
            rect(Number(x), 174, 11, 14, String(c), stroke(0.4)) +
            Array.from({ length: 3 }, (_, r) =>
              path(
                `M${Number(x) + 1} ${177 + r * 4} l2.25 -2 l2.25 2 l2.25 -2 l2.25 2`,
                'none',
                `stroke="${P.creamLight}" stroke-width="0.7"`,
              ),
            ).join(''),
        )
        .join(''),
    // Llamas in their festival tassels.
    llama(196, 186, P.creamLight, P.coral) +
      llama(228, 188, mix(P.sandDark, P.creamLight, 0.4), P.turquoise),
    // Potato and quinoa plots in the foreground.
    [0, 1, 2]
      .map((i) =>
        path(
          `M${262 + i * 18} 190 Q${270 + i * 18} 178 ${278 + i * 18} 190 Z`,
          [P.green, mix(P.coral, P.saffron, 0.4), P.green][i] ?? P.green,
          'opacity="0.9"',
        ),
      )
      .join('') +
      Array.from({ length: 6 }, (_, i) =>
        circle(266 + i * 8, 184 - (i % 2) * 2, 1.4, P.saffron),
      ).join(''),
    // A rainbow arching over the valley after the rain.
    [P.coral, P.saffron, P.green, P.turquoise, P.cobalt]
      .map((c, i) =>
        path(
          `M${180 + i * 3} 78 A${70 - i * 3} ${50 - i * 3} 0 0 1 ${320 - i * 3} 78`,
          'none',
          `stroke="${c}" stroke-width="2.2" opacity="0.32"`,
        ),
      )
      .join(''),
    // A condor gliding on the mountain air.
    path(
      'M110 34 Q92 28 76 34 Q90 32 98 36 Q104 36 110 38 Q116 36 122 36 Q130 32 144 34 Q128 28 110 34 Z',
      P.navy,
    ) + path('M108 34 Q110 30 112 34 Z', P.creamLight),
  ],
};
