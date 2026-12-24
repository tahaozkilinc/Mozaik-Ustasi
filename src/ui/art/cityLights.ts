import { PALETTE as P } from '../theme';
import { GROUND } from './cityParts';

/*
 * Lamplight for the city scenes after dark. The pieces are flat drawings whose windows
 * and doors are small dark openings; at night each one is lit from inside with a warm
 * glow, and a gate wide enough for a cart gets a torch on either side. The layer is
 * always in the picture but hidden by day (CSS), so the drawing itself never changes.
 */

const NAVY = `fill="${P.navy}"`;
// A dark opening, solid or see-through enough to read as a window (shading is fainter).
const OPENING_FILL = `${NAVY}(?: opacity="0?\\.(?:4[5-9]|[5-9])\\d*")?`;
/** At most this many torches in one scene, by the widest gates, so a town is not ablaze. */
const MAX_TORCHES = 6;
const LAMP = '#ffe6a0';
const LAMP_DEEP = '#ffad45';
const NUM = '(-?[\\d.]+)';

interface Opening {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** The shape itself, to fill again in lamplight. */
  readonly shape: string;
  /** A great portal: too big to fill with light, but it gets torches. */
  readonly portal: boolean;
}

const RECT = new RegExp(
  `<rect x="${NUM}" y="${NUM}" width="${NUM}" height="${NUM}" ${OPENING_FILL} ?/>`,
  'g',
);
// archWindow(): up one side, a half circle over the top, down the other side.
const ARCH = new RegExp(
  `<path d="M${NUM} ${NUM} V${NUM} A${NUM} ${NUM} 0 0 1 ${NUM} ${NUM} V${NUM} Z" ${OPENING_FILL} ?/>`,
  'g',
);

// A pointed arch: up one side, a curve to a point, down the other side.
const POINTED = new RegExp(
  `<path d="M${NUM} ${NUM} V${NUM} Q${NUM} ${NUM} ${NUM} ${NUM} V${NUM} Z" ${OPENING_FILL} ?/>`,
  'g',
);

/** A window or a door: small, solid and not a thin post such as a mast or a pole. */
function looksLikeOpening(w: number, h: number): boolean {
  return w >= 2.5 && w <= 26 && h >= 3 && h <= 40 && h <= w * 5;
}

/** A city gate or a mosque portal, wider than any door. */
function looksLikePortal(w: number, h: number): boolean {
  const wide = w > 26 && w <= 60 && h >= w * 0.8 && h <= 80;
  const tall = w >= 12 && w <= 26 && h > 40 && h <= 80;
  return wide || tall;
}

function sized(w: number, h: number): { keep: boolean; portal: boolean } {
  const portal = looksLikePortal(w, h);
  return { keep: portal || looksLikeOpening(w, h), portal };
}

/** The windows and doors drawn in a piece; none for a piece drawn under a transform. */
export function openingsIn(markup: string): Opening[] {
  if (markup.includes('transform=')) return [];
  const found: Opening[] = [];
  for (const m of markup.matchAll(RECT)) {
    const [x, y, w, h] = m.slice(1, 5).map(Number) as [number, number, number, number];
    const { keep, portal } = sized(w, h);
    if (keep) found.push({ x, y, w, h, shape: m[0], portal });
  }
  for (const m of markup.matchAll(ARCH)) {
    const [x = 0, bottom = 0, side = 0, , , x2 = 0] = m.slice(1, 7).map(Number);
    const w = x2 - x;
    const top = side - w / 2;
    const h = bottom - top;
    const { keep, portal } = sized(w, h);
    if (keep) found.push({ x, y: top, w, h, shape: m[0], portal });
  }
  for (const m of markup.matchAll(POINTED)) {
    const [x = 0, bottom = 0, side = 0, , peak = 0, x2 = 0] = m.slice(1, 7).map(Number);
    const top = Math.min(side, peak);
    const w = x2 - x;
    const h = bottom - top;
    const { keep, portal } = sized(w, h);
    if (keep) found.push({ x, y: top, w, h, shape: m[0], portal });
  }
  return found;
}

const f = (n: number): string => (Math.round(n * 10) / 10).toString();

/** A torch on a wall bracket, its flame flickering (CSS) around its own base. */
function torch(x: number, y: number, index: number): string {
  const k = 1.5;
  const flame = (height: number, width: number, fill: string, cls: string): string =>
    `<path class="${cls}" d="M${f(x)} ${f(y - height * k)} ` +
    `C${f(x + width * k)} ${f(y - height * 0.5 * k)} ${f(x + width * 0.75 * k)} ${f(y - 0.6 * k)} ${f(x)} ${f(y - 0.6 * k)} ` +
    `C${f(x - width * 0.75 * k)} ${f(y - 0.6 * k)} ${f(x - width * k)} ${f(y - height * 0.5 * k)} ${f(x)} ${f(y - height * k)} Z" fill="${fill}"/>`;
  return (
    `<g class="torch" style="--flicker:${(index % 5) * 0.23}s">` +
    `<circle class="torch-glow" cx="${f(x)}" cy="${f(y - 3 * k)}" r="${f(9 * k)}" fill="url(#lamp-halo)"/>` +
    `<rect x="${f(x - 0.6 * k)}" y="${f(y)}" width="${f(1.2 * k)}" height="${f(4.5 * k)}" fill="${P.navy}"/>` +
    `<rect x="${f(x - 1.7 * k)}" y="${f(y - 0.5 * k)}" width="${f(3.4 * k)}" height="${f(1.4 * k)}" rx="0.5" fill="${P.navy}"/>` +
    flame(6.5, 2.3, LAMP_DEEP, 'flame') +
    flame(4.2, 1.2, LAMP, 'flame') +
    `</g>`
  );
}

/** A torch on a pole standing on the square, for a scene without a gate. */
function standingTorch(x: number, index: number): string {
  const top = GROUND - 16;
  return rect(x - 0.7, top, 1.4, GROUND - top, P.navy) + torch(x, top, index);
}

const rect = (x: number, y: number, w: number, h: number, fill: string): string =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}"/>`;

/**
 * The lamplight layer for the built pieces: glows behind and over every opening, and
 * torches beside each gate. Empty when nothing is built yet.
 */
export function cityLights(builtPieces: readonly string[]): string {
  const openings = builtPieces.flatMap(openingsIn);
  if (builtPieces.length === 0) return '';
  const glows: string[] = [];
  const panes: string[] = [];
  const torches: string[] = [];
  openings.forEach((o, i) => {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    // In a town with many windows the halos would run together: smaller, and only some.
    const busy = openings.length > 14;
    const r = Math.max(o.w, o.h) * (busy ? 0.75 : 1.25) + (busy ? 2 : 4);
    if (!o.portal && (!busy || i % 2 === 0)) {
      glows.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="url(#lamp-halo)"/>`);
    }
    // Not every window is lit: about one in four stays dark, as in a real town at night.
    const dark = o.portal || (i % 4 === 3 && o.w < 8);
    if (!dark) {
      panes.push(
        o.shape
          .replace(/ opacity="[\d.]+"/, '')
          .replace(NAVY, `fill="url(#lamp-pane)"`)
          .replace(/ ?\/>$/, ` class="pane" style="--glow:${(i % 7) * 0.4}s" />`),
      );
    }
  });
  // Gates at the foot of a wall, wide enough for a cart and standing on the ground.
  openings
    .map((o, i) => ({ o, i }))
    .filter(({ o }) => o.w >= 8 && o.y + o.h >= GROUND - 24)
    .sort((a, b) => b.o.w - a.o.w)
    .slice(0, MAX_TORCHES / 2)
    .forEach(({ o, i }) => {
      const y = o.y + Math.min(o.h * 0.35, 12) + 2;
      torches.push(torch(o.x - 4.5, y, i), torch(o.x + o.w + 4.5, y, i + 2));
    });
  // No gate to light: two torches stand on the square instead, once a little is built.
  if (torches.length === 0 && builtPieces.length >= 2) {
    torches.push(standingTorch(96, 1), standingTorch(224, 3));
  }
  if (glows.length === 0 && torches.length === 0) return '';
  return (
    `<g class="city-lights" aria-hidden="true">` +
    `<g class="glows">${glows.join('')}</g>` +
    `<g class="panes">${panes.join('')}</g>` +
    torches.join('') +
    `</g>`
  );
}

/** Gradients the lamplight uses; one copy per scene is enough (ids are shared, same look). */
export const LIGHT_DEFS =
  `<defs>` +
  `<radialGradient id="lamp-halo">` +
  `<stop offset="0" stop-color="${LAMP}" stop-opacity="0.8"/>` +
  `<stop offset="0.4" stop-color="${LAMP_DEEP}" stop-opacity="0.32"/>` +
  `<stop offset="1" stop-color="${LAMP_DEEP}" stop-opacity="0"/>` +
  `</radialGradient>` +
  `<linearGradient id="lamp-pane" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="${LAMP}"/>` +
  `<stop offset="1" stop-color="${LAMP_DEEP}"/>` +
  `</linearGradient>` +
  `</defs>`;
