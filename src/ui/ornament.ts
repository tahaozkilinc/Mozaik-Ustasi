import type { CityId } from '../core/meta';
import { PALETTE } from './theme';

const svgUrl = (svg: string): string => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** Four-petal rosette, the recurring mark of the UI. */
export function rosette(cx: number, cy: number, r: number, petal: string, heart: string): string {
  const p = r * 0.55;
  return `<g>
    <ellipse cx="${cx}" cy="${cy - p}" rx="${r * 0.32}" ry="${r * 0.5}" fill="${petal}"/>
    <ellipse cx="${cx}" cy="${cy + p}" rx="${r * 0.32}" ry="${r * 0.5}" fill="${petal}"/>
    <ellipse cx="${cx - p}" cy="${cy}" rx="${r * 0.5}" ry="${r * 0.32}" fill="${petal}"/>
    <ellipse cx="${cx + p}" cy="${cy}" rx="${r * 0.5}" ry="${r * 0.32}" fill="${petal}"/>
    <circle cx="${cx}" cy="${cy}" r="${r * 0.28}" fill="${heart}"/>
  </g>`;
}

/**
 * Nine-slice cini frame for panels: double cobalt rule, a bead-and-lozenge band that
 * repeats along the edges, and rosettes in the corners.
 */
export const PANEL_FRAME_SLICE = 20;
export function panelFrame(): string {
  const size = 64;
  const s = PANEL_FRAME_SLICE;
  const mid = size / 2;
  const lozenge = (x: number, y: number): string =>
    `<path d="M${x} ${y - 4}L${x + 4} ${y}L${x} ${y + 4}L${x - 4} ${y}Z" fill="${PALETTE.turquoise}"/>`;
  const bead = (x: number, y: number): string =>
    `<circle cx="${x}" cy="${y}" r="1.6" fill="${PALETTE.coral}"/>`;
  const band = s / 2;
  const edges = [
    lozenge(mid, band),
    lozenge(mid, size - band),
    lozenge(band, mid),
    lozenge(size - band, mid),
    bead(mid - 12, band),
    bead(mid + 12, band),
    bead(mid - 12, size - band),
    bead(mid + 12, size - band),
    bead(band, mid - 12),
    bead(band, mid + 12),
    bead(size - band, mid - 12),
    bead(size - band, mid + 12),
  ].join('');
  const corners = [
    [band, band],
    [size - band, band],
    [band, size - band],
    [size - band, size - band],
  ]
    .map(([x, y]) => rosette(x ?? 0, y ?? 0, 7, PALETTE.cobalt, PALETTE.coral))
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect x="1.5" y="1.5" width="${size - 3}" height="${size - 3}" rx="7" fill="${PALETTE.creamLight}" stroke="${PALETTE.cobalt}" stroke-width="3"/>
    <rect x="${s - 2}" y="${s - 2}" width="${size - 2 * (s - 2)}" height="${size - 2 * (s - 2)}" fill="none" stroke="${PALETTE.cobalt}" stroke-width="1.5"/>
    ${edges}${corners}
  </svg>`;
  return svgUrl(svg);
}

/** Faint eight-pointed star lattice for the page background. */
export function backgroundPattern(): string {
  const size = 56;
  const c = size / 2;
  const star = (r: number): string => {
    const points: string[] = [];
    for (let i = 0; i < 16; i++) {
      const radius = i % 2 === 0 ? r : r * 0.62;
      const angle = (Math.PI / 8) * i;
      points.push(
        `${(c + radius * Math.cos(angle)).toFixed(2)},${(c + radius * Math.sin(angle)).toFixed(2)}`,
      );
    }
    return points.join(' ');
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <polygon points="${star(13)}" fill="none" stroke="${PALETTE.sand}" stroke-width="1" opacity="0.55"/>
    <circle cx="${c}" cy="${c}" r="2.2" fill="${PALETTE.sand}" opacity="0.6"/>
    <circle cx="0" cy="0" r="2" fill="${PALETTE.sand}" opacity="0.5"/>
    <circle cx="${size}" cy="0" r="2" fill="${PALETTE.sand}" opacity="0.5"/>
    <circle cx="0" cy="${size}" r="2" fill="${PALETTE.sand}" opacity="0.5"/>
    <circle cx="${size}" cy="${size}" r="2" fill="${PALETTE.sand}" opacity="0.5"/>
  </svg>`;
  return svgUrl(svg);
}

type PatternName =
  | 'meander'
  | 'guilloche'
  | 'seljuk'
  | 'iznik'
  | 'zellige'
  | 'azulejo'
  | 'talavera'
  | 'seigaiha'
  | 'girih'
  | 'delftware'
  | 'jaali'
  | 'lotus'
  | 'boteh'
  | 'chakana'
  | 'tessera'
  | 'alicatado'
  | 'kawung';

/** The tile pattern each city's craft is known for, used behind its levels. */
export const CITY_PATTERN: Readonly<Record<CityId, PatternName>> = {
  troy: 'meander',
  ephesus: 'meander',
  byzantium: 'guilloche',
  konya: 'seljuk',
  ottoman: 'iznik',
  fez: 'zellige',
  lisbon: 'azulejo',
  puebla: 'talavera',
  kyoto: 'seigaiha',
  samarkand: 'girih',
  delft: 'delftware',
  jaipur: 'jaali',
  cairo: 'lotus',
  isfahan: 'boteh',
  cusco: 'chakana',
  ravenna: 'tessera',
  granada: 'alicatado',
  yogyakarta: 'kawung',
};

const LINE = `fill="none" stroke="${PALETTE.sandDark}" stroke-width="1.2" stroke-opacity="0.34"`;

function patternSvg(name: PatternName, accent: string): { svg: string; size: number } {
  const dot = (x: number, y: number, r = 1.8): string =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${accent}" opacity="0.22"/>`;
  switch (name) {
    case 'meander':
      return {
        size: 40,
        svg: `<path d="M4 36 V4 H36 V32 H12 V12 H28 V24 H20" ${LINE}/>`,
      };
    case 'guilloche':
      return {
        size: 36,
        svg:
          (
            [
              [0, 0],
              [36, 0],
              [0, 36],
              [36, 36],
              [18, 18],
            ] as const
          )
            .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="17" ${LINE}/>`)
            .join('') +
          dot(18, 0) +
          dot(0, 18) +
          dot(36, 18) +
          dot(18, 36),
      };
    case 'seljuk':
      return {
        size: 48,
        svg:
          `<rect x="13" y="13" width="22" height="22" ${LINE}/>` +
          `<rect x="13" y="13" width="22" height="22" transform="rotate(45 24 24)" ${LINE}/>` +
          `<path d="M24 0 V6 M24 42 V48 M0 24 H6 M42 24 H48" ${LINE}/>` +
          dot(24, 24, 2.4),
      };
    case 'iznik':
      return {
        size: 56,
        svg:
          `<polygon points="${starPoints(28, 28, 13, 8)}" ${LINE}/>` +
          dot(28, 28, 2.2) +
          dot(0, 0) +
          dot(56, 0) +
          dot(0, 56) +
          dot(56, 56),
      };
    case 'zellige':
      return {
        size: 44,
        svg:
          `<polygon points="${starPoints(22, 22, 14, 8)}" ${LINE}/>` +
          `<polygon points="${starPoints(22, 22, 7, 8)}" fill="${accent}" opacity="0.14"/>` +
          `<rect x="-4" y="-4" width="8" height="8" transform="rotate(45 0 0)" ${LINE}/>` +
          `<rect x="40" y="40" width="8" height="8" transform="rotate(45 44 44)" ${LINE}/>`,
      };
    case 'azulejo':
      return {
        size: 48,
        svg:
          `<rect x="0.5" y="0.5" width="47" height="47" ${LINE}/>` +
          `<path d="M24 10 Q31 17 24 24 Q17 17 24 10 Z M24 38 Q31 31 24 24 Q17 31 24 38 Z M10 24 Q17 17 24 24 Q17 31 10 24 Z M38 24 Q31 17 24 24 Q31 31 38 24 Z" fill="${accent}" opacity="0.16"/>` +
          `<path d="M0 10 A10 10 0 0 0 10 0 M38 0 A10 10 0 0 0 48 10 M48 38 A10 10 0 0 0 38 48 M10 48 A10 10 0 0 0 0 38" ${LINE}/>`,
      };
    case 'talavera':
      return {
        size: 44,
        svg:
          [0, 90, 180, 270]
            .map(
              (a) =>
                `<ellipse cx="22" cy="13" rx="4.5" ry="8" transform="rotate(${a} 22 22)" fill="${accent}" opacity="0.16"/>`,
            )
            .join('') +
          dot(22, 22, 2.6) +
          dot(0, 0, 3) +
          dot(44, 0, 3) +
          dot(0, 44, 3) +
          dot(44, 44, 3),
      };
    case 'girih':
    case 'delftware':
    case 'jaali':
      return { size: 48, svg: extraPattern(name, accent) };
    case 'lotus':
      // An Egyptian frieze of open lotus flowers and closed buds.
      return {
        size: 48,
        svg:
          `<path d="M0 40 H48" ${LINE}/>` +
          `<path d="M12 40 V30 M12 30 Q4 26 6 16 Q10 24 12 30 Q14 24 18 16 Q20 26 12 30 M12 30 Q12 20 12 12" ${LINE}/>` +
          `<path d="M36 40 V28 M36 28 Q31 24 33 18 Q36 14 39 18 Q41 24 36 28" ${LINE}/>` +
          dot(36, 22) +
          dot(12, 34, 1.4),
      };
    case 'boteh':
      // The Persian paisley: a teardrop with a curled tip, set in alternate rows.
      return {
        size: 48,
        svg:
          `<path d="M14 22 Q4 22 4 14 Q4 4 14 4 Q22 4 20 12 Q18 8 14 10 Q10 12 12 16 Q16 22 24 18 Q22 22 14 22 Z" ${LINE}/>` +
          `<path d="M38 46 Q28 46 28 38 Q28 28 38 28 Q46 28 44 36 Q42 32 38 34 Q34 36 36 40 Q40 46 48 42 Q46 46 38 46 Z" ${LINE}/>` +
          dot(12, 14) +
          dot(36, 38),
      };
    case 'tessera':
      // Ravenna's vaults: small gold stars set in a lattice of square stones.
      return {
        size: 40,
        svg:
          `<path d="M20 12 L22 18 L28 20 L22 22 L20 28 L18 22 L12 20 L18 18 Z" ${LINE}/>` +
          dot(20, 20, 1.6) +
          dot(0, 0, 1.4) +
          dot(40, 0, 1.4) +
          dot(0, 40, 1.4) +
          dot(40, 40, 1.4),
      };
    case 'alicatado':
      // Granada's cut tile: an eight-pointed star with strapwork running to its neighbours.
      return {
        size: 48,
        svg:
          `<polygon points="${starPoints(24, 24, 12, 8)}" ${LINE}/>` +
          `<path d="M24 0 V8 M24 40 V48 M0 24 H8 M40 24 H48" ${LINE}/>` +
          dot(24, 24, 2.4),
      };
    case 'kawung':
      // Javanese kawung: four oval petals meeting at a point, repeated in a grid.
      return {
        size: 40,
        svg:
          [45, 135, 225, 315]
            .map(
              (a) =>
                `<ellipse cx="20" cy="9" rx="5" ry="9" transform="rotate(${a} 20 20)" ${LINE}/>`,
            )
            .join('') + dot(20, 20, 1.8),
      };
    case 'chakana':
      // The Andean stepped cross, with its round hole at the centre.
      return {
        size: 40,
        svg:
          `<path d="M16 4 H24 V10 H30 V16 H36 V24 H30 V30 H24 V36 H16 V30 H10 V24 H4 V16 H10 V10 H16 Z" ${LINE}/>` +
          `<circle cx="20" cy="20" r="3.4" ${LINE}/>` +
          dot(0, 0) +
          dot(40, 40) +
          dot(40, 0) +
          dot(0, 40),
      };
    case 'seigaiha':
      return {
        size: 40,
        svg: (
          [
            [0, 20],
            [40, 20],
            [20, 40],
            [20, 0],
            [0, 0],
            [40, 0],
          ] as const
        )
          .map(([x, y]) =>
            [16, 11, 6]
              .map((r) => `<path d="M${x - r} ${y} A${r} ${r} 0 0 1 ${x + r} ${y}" ${LINE}/>`)
              .join(''),
          )
          .join(''),
      };
  }
}

function extraPattern(name: 'girih' | 'delftware' | 'jaali', accent: string): string {
  const dot = (x: number, y: number, r = 1.8): string =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${accent}" opacity="0.22"/>`;
  switch (name) {
    case 'girih':
      return (
        `<path d="M0 24 L24 0 L48 24 L24 48 Z" ${LINE}/>` +
        `<polygon points="${starPoints(24, 24, 9, 8)}" fill="${accent}" opacity="0.14"/>` +
        dot(0, 0) +
        dot(48, 0) +
        dot(0, 48) +
        dot(48, 48)
      );
    case 'delftware':
      return (
        `<rect x="0.5" y="0.5" width="47" height="47" ${LINE}/>` +
        `<circle cx="24" cy="24" r="13" ${LINE}/>` +
        [0, 90, 180, 270]
          .map(
            (a) =>
              `<ellipse cx="24" cy="18" rx="3" ry="6" transform="rotate(${a} 24 24)" fill="${accent}" opacity="0.16"/>`,
          )
          .join('') +
        `<path d="M2 8 Q6 6 8 2 M40 2 Q42 6 46 8 M46 40 Q42 42 40 46 M8 46 Q6 42 2 40" ${LINE}/>`
      );
    case 'jaali':
      return (
        `<path d="M8 48 V22 Q8 8 24 4 Q40 8 40 22 V48" ${LINE}/>` +
        `<path d="M12 44 L36 20 M12 20 L36 44 M12 32 L24 20 L36 32 L24 44 Z" fill="none" stroke="${accent}" stroke-width="1" stroke-opacity="0.22"/>`
      );
  }
}

function starPoints(cx: number, cy: number, r: number, tips: number): string {
  const points: string[] = [];
  for (let i = 0; i < tips * 2; i++) {
    const radius = i % 2 === 0 ? r : r * 0.62;
    const angle = (Math.PI / tips) * i;
    points.push(
      `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`,
    );
  }
  return points.join(' ');
}

/** A city's craft pattern as a CSS image, tinted with the city's accent. */
export function cityPattern(city: CityId, accent: string): string {
  const { svg, size } = patternSvg(CITY_PATTERN[city], accent);
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${svg}</svg>`,
  );
}

/** Title flourish: tapering rules with a rosette at the centre. */
export function dividerSvg(width = 220): string {
  const c = width / 2;
  return `<svg class="divider" viewBox="0 0 ${width} 18" width="${width}" height="18" aria-hidden="true">
    <path d="M8 9 Q ${c / 2} 4 ${c - 16} 9 Q ${c / 2} 14 8 9Z" fill="${PALETTE.turquoise}"/>
    <path d="M${width - 8} 9 Q ${c + c / 2} 4 ${c + 16} 9 Q ${c + c / 2} 14 ${width - 8} 9Z" fill="${PALETTE.turquoise}"/>
    ${rosette(c, 9, 8, PALETTE.coral, PALETTE.saffron)}
  </svg>`;
}

export function applyOrnaments(root: HTMLElement): void {
  root.style.setProperty('--panel-frame', panelFrame());
  root.style.setProperty('--panel-frame-slice', String(PANEL_FRAME_SLICE));
  root.style.setProperty('--bg-pattern', backgroundPattern());
}
