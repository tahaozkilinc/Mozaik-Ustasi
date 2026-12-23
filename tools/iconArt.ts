import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import opentype from 'opentype.js';

/*
 * The app icon, drawn as SVG in the game's own visual language: a finished mosaic from the
 * game (level 109, "Spring Garden", an Iznik medallion, read from its level file) laid in
 * glossy tiles on the board's navy frame, with the name set underneath. The lettering is
 * turned into outlines so the icon looks the same wherever it is drawn. Layers are kept
 * apart so the Android adaptive icon can use the background and the artwork separately.
 */

const C = {
  navy: '#1c2541',
  navyDeep: '#111833',
  cobalt: '#2448a2',
  turquoise: '#1f9e99',
  saffron: '#e2a038',
  gold: '#f2c35a',
  wordGold: '#f7c95e',
  cream: '#f6ecd6',
  grout: '#d9c8a2',
  white: '#fffdf7',
} as const;

const SIZE = 1024;

/** The level whose finished mosaic the icon shows: "Spring Garden", an Iznik medallion. */
const ICON_LEVEL = 'src/levels/data/level-109.json';
/** Rings of cells trimmed from each side so the medallion fills the board. */
const TRIM = 1;

/** The level's mosaic as colour names, null for an unglazed cream cell. */
function mosaic(): (string | null)[][] {
  const level = JSON.parse(readFileSync(resolve(ICON_LEVEL), 'utf8')) as {
    mosaic: string[];
    palette: string[];
  };
  return level.mosaic
    .slice(TRIM, level.mosaic.length - TRIM)
    .map((row) =>
      [...row.slice(TRIM, row.length - TRIM)].map((cell) =>
        cell === '.' ? null : (level.palette[Number(cell) - 1] ?? null),
      ),
    );
}

/** Face (light, base) and side colour of each tile, as the game shades them. */
const GLAZE: Record<string, { light: string; base: string; side: string }> = {
  cobalt: { light: '#4f7ee6', base: '#2448a2', side: '#152c66' },
  turquoise: { light: '#3cc8c0', base: '#1f9e99', side: '#126460' },
  coral: { light: '#ef7055', base: '#c63d28', side: '#7f2618' },
  aubergine: { light: '#9a5390', base: '#74366a', side: '#47203f' },
  green: { light: '#5aae70', base: '#3f8a55', side: '#245434' },
  saffron: { light: '#f4c25e', base: '#e2a038', side: '#9a6416' },
  ground: { light: '#fffaf0', base: '#f1e5cb', side: '#cdb88f' },
};

function background(): string {
  const stars: string[] = [];
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 7; x++) {
      stars.push(`<use href="#bgstar" x="${74 + x * 146 + (y % 2) * 73}" y="${74 + y * 146}"/>`);
    }
  }
  return `
  <defs>
    <radialGradient id="bg" cx="50%" cy="34%" r="80%">
      <stop offset="0" stop-color="#4b7cf0"/>
      <stop offset="0.45" stop-color="${C.cobalt}"/>
      <stop offset="1" stop-color="${C.navyDeep}"/>
    </radialGradient>
    <path id="bgstar" d="M0 -16 L4.6 -4.6 L16 0 L4.6 4.6 L0 16 L-4.6 4.6 L-16 0 L-4.6 -4.6 Z"/>
  </defs>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#bg)"/>
  <g fill="${C.white}" opacity="0.07">${stars.join('')}</g>`;
}

/** The game board with the finished mosaic, its top-left corner at (x, y). */
function board(x: number, y: number, size: number): string {
  const border = size * 0.085;
  const inner = size - border * 2;
  const cells = mosaic();
  const grid = cells.length;
  const cell = inner / grid;
  const tile = cell * 0.9;
  const radius = tile * 0.2;
  const lip = tile * 0.12;
  const beads: string[] = [];
  const steps = grid * 2;
  for (let i = 0; i <= steps; i++) {
    const p = border + (inner / steps) * i;
    for (const [bx, by] of [
      [x + p, y + border * 0.4],
      [x + p, y + size - border * 0.4],
      [x + border * 0.4, y + p],
      [x + size - border * 0.4, y + p],
    ]) {
      beads.push(
        `<circle cx="${bx!.toFixed(1)}" cy="${by!.toFixed(1)}" r="${(size * 0.0085).toFixed(1)}"/>`,
      );
    }
  }
  const gradients = Object.entries(GLAZE)
    .map(
      ([, g], i) =>
        `<linearGradient id="glaze${i}" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${g.light}"/><stop offset="1" stop-color="${g.base}"/></linearGradient>`,
    )
    .join('');
  const keys = Object.keys(GLAZE);
  const tiles: string[] = [];
  cells.forEach((row, r) => {
    row.forEach((colour, c) => {
      const key = colour ?? 'ground';
      const glaze = GLAZE[key]!;
      const tx = x + border + cell * c + (cell - tile) / 2;
      const ty = y + border + cell * r + (cell - tile) / 2 - lip / 2;
      const shine = key === 'ground' ? 0.5 : 0.42;
      tiles.push(
        `<rect x="${tx.toFixed(1)}" y="${(ty + lip).toFixed(1)}" width="${tile.toFixed(1)}" height="${tile.toFixed(1)}" rx="${radius.toFixed(1)}" fill="${glaze.side}"/>` +
          `<rect x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" width="${tile.toFixed(1)}" height="${tile.toFixed(1)}" rx="${radius.toFixed(1)}" fill="url(#glaze${keys.indexOf(key)})"/>` +
          `<ellipse cx="${(tx + tile * 0.33).toFixed(1)}" cy="${(ty + tile * 0.26).toFixed(1)}" rx="${(tile * 0.22).toFixed(1)}" ry="${(tile * 0.1).toFixed(1)}" transform="rotate(-28 ${(tx + tile * 0.33).toFixed(1)} ${(ty + tile * 0.26).toFixed(1)})" fill="${C.white}" opacity="${shine}"/>`,
      );
    });
  });
  const round = size * 0.11;
  return `
  <defs>
    ${gradients}
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${C.gold}" stop-opacity="0.5"/>
      <stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size * 0.72}" fill="url(#glow)"/>
  <rect x="${x}" y="${y + size * 0.035}" width="${size}" height="${size}" rx="${round}" fill="${C.navyDeep}" opacity="0.5"/>
  <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${round}" fill="${C.navy}"/>
  <rect x="${x + border * 0.4 - size * 0.02}" y="${y + border * 0.4 - size * 0.02}" width="${size - border * 0.8 + size * 0.04}" height="${size - border * 0.8 + size * 0.04}" rx="${round * 0.8}" fill="none" stroke="${C.turquoise}" stroke-width="${size * 0.012}"/>
  <g fill="${C.gold}">${beads.join('')}</g>
  <rect x="${x + border}" y="${y + border}" width="${inner}" height="${inner}" rx="${size * 0.02}" fill="${C.grout}"/>
  ${tiles.join('')}`;
}

function sparkles(points: readonly (readonly [number, number, number])[]): string {
  return points
    .map(
      ([x, y, r], i) =>
        `<path d="M${x} ${y - r} Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y} Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r} Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y} Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r} Z" fill="${i % 2 ? C.gold : C.white}"/>`,
    )
    .join('');
}

let font: opentype.Font | null = null;

/** "Mozaik Master" in El Messiri Bold as outlines, centred on x with its baseline at y. */
function wordmark(centre: number, baseline: number, maxWidth: number, maxSize: number): string {
  // A copy of exactly the file's bytes: a Buffer can sit inside a larger shared block.
  font ??= opentype.parse(
    new Uint8Array(
      readFileSync(
        resolve('node_modules/@fontsource/el-messiri/files/el-messiri-latin-700-normal.woff'),
      ),
    ).buffer,
  );
  const first = 'Mozaik';
  const second = 'Master';
  const gap = 0.26;
  const widthAt = (size: number): number =>
    font!.getAdvanceWidth(first, size) + size * gap + font!.getAdvanceWidth(second, size);
  const size = Math.min(maxSize, (maxSize * maxWidth) / widthAt(maxSize));
  const left = centre - widthAt(size) / 2;
  const a = font.getPath(first, left, baseline, size).toPathData(1);
  const b = font
    .getPath(second, left + font.getAdvanceWidth(first, size) + size * gap, baseline, size)
    .toPathData(1);
  return `
  <defs>
    <filter id="wordShadow" x="-10%" y="-30%" width="120%" height="170%">
      <feDropShadow dx="0" dy="${size * 0.06}" stdDeviation="${size * 0.06}" flood-color="${C.navyDeep}" flood-opacity="0.6"/>
    </filter>
  </defs>
  <g filter="url(#wordShadow)">
    <path d="${a}" fill="${C.white}"/>
    <path d="${b}" fill="${C.wordGold}"/>
  </g>`;
}

/** The labelled art: the board above, the name below. */
const labelled = (): string =>
  `${board(182, 64, 660)}${sparkles([
    [858, 112, 34],
    [146, 640, 22],
    [880, 690, 18],
  ])}${wordmark(512, 934, 790, 128)}`;

/** The mark alone, for places that already print the name beside it. */
const markOnly = (): string =>
  `${board(162, 152, 700)}${sparkles([
    [872, 150, 36],
    [140, 860, 22],
  ])}`;

export type IconLayer = 'full' | 'background' | 'foreground';

/**
 * The icon at 1024x1024. `full` is square, full bleed: the stores and launchers round the
 * corners themselves. `rounded` adds the corner for places that show the file as is (web).
 * `label: false` leaves out the name, for places that print it beside the icon.
 */
export function iconSvg(
  layer: IconLayer = 'full',
  options: { rounded?: boolean; label?: boolean } = {},
): string {
  const art = options.label === false ? markOnly() : labelled();
  const body =
    layer === 'background' ? background() : layer === 'foreground' ? art : `${background()}${art}`;
  const clip = options.rounded
    ? `<clipPath id="round"><rect width="${SIZE}" height="${SIZE}" rx="224"/></clipPath>`
    : '';
  const open = options.rounded ? '<g clip-path="url(#round)">' : '<g>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">${clip}${open}${body}</g></svg>`;
}

export type TileKind = 'cobalt' | 'turquoise' | 'coral' | 'aubergine' | 'green' | 'saffron';

const TILE_SHADES: Record<TileKind, { light: string; base: string; side: string; rim: string }> = {
  cobalt: { light: '#4f7ee6', base: '#2448a2', side: '#152c66', rim: '#9db8ff' },
  turquoise: { light: '#3cc8c0', base: '#1f9e99', side: '#126460', rim: '#a3ece6' },
  coral: { light: '#ef7055', base: '#c63d28', side: '#7f2618', rim: '#ffb3a1' },
  aubergine: { light: '#9a5390', base: '#74366a', side: '#47203f', rim: '#e0aad6' },
  green: { light: '#5aae70', base: '#3f8a55', side: '#245434', rim: '#b5e6c2' },
  saffron: { light: '#f4c25e', base: '#e2a038', side: '#9a6416', rim: '#ffe2a6' },
};

/** Each colour's glaze motif, as the game paints it (src/ui/art/motifs.ts), at radius r. */
function motif(kind: TileKind, r: number): string {
  const f = (n: number): string => (n * r).toFixed(1);
  switch (kind) {
    case 'cobalt':
      return `<path d="M0 ${f(0.95)} Q${f(-0.95)} ${f(0.5)} ${f(-0.72)} ${f(-0.55)} Q${f(-0.4)} ${f(-0.15)} ${f(-0.28)} ${f(-0.35)} L0 ${f(-0.95)} L${f(0.28)} ${f(-0.35)} Q${f(0.4)} ${f(-0.15)} ${f(0.72)} ${f(-0.55)} Q${f(0.95)} ${f(0.5)} 0 ${f(0.95)} Z"/>`;
    case 'turquoise':
      return (
        [0, 1, 2, 3, 4]
          .map((i) => {
            const a = -Math.PI / 2 + (i - 2) * 0.48;
            const deg = (a * 180) / Math.PI;
            return `<ellipse cx="${f(Math.cos(a) * 0.5)}" cy="${f(0.05 + Math.sin(a) * 0.5)}" rx="${f(0.42)}" ry="${f(0.2)}" transform="rotate(${deg.toFixed(1)} ${f(Math.cos(a) * 0.5)} ${f(0.05 + Math.sin(a) * 0.5)})"/>`;
          })
          .join('') +
        `<path d="M${f(-0.34)} ${f(0.2)} L${f(0.34)} ${f(0.2)} L${f(0.16)} ${f(0.9)} L${f(-0.16)} ${f(0.9)} Z"/>`
      );
    case 'coral':
      return Array.from({ length: 8 }, (_, i) => {
        const a = (Math.PI / 4) * i;
        return `<circle cx="${f(Math.cos(a) * 0.58)}" cy="${f(Math.sin(a) * 0.58)}" r="${f(0.3)}"/>`;
      }).join('');
    case 'aubergine':
      return (
        [
          [0, -0.5],
          [-0.42, 0.18],
          [0.42, 0.18],
        ]
          .map(([x, y]) => `<circle cx="${f(x!)}" cy="${f(y!)}" r="${f(0.3)}"/>`)
          .join('') +
        `<path d="M${f(-0.85)} ${f(0.78)} Q${f(-0.42)} ${f(0.5)} 0 ${f(0.78)} Q${f(0.42)} ${f(1.06)} ${f(0.85)} ${f(0.78)}" fill="none" stroke="${C.white}" stroke-width="${f(0.16)}" stroke-linecap="round"/>`
      );
    case 'green':
      return `<path d="M${f(-0.8)} ${f(0.8)} Q${f(-0.75)} ${f(-0.55)} ${f(0.85)} ${f(-0.85)} Q${f(0.55)} ${f(0.6)} ${f(-0.8)} ${f(0.8)} Z"/>`;
    case 'saffron':
      return `<path d="${Array.from({ length: 16 }, (_, i) => {
        const radius = i % 2 === 0 ? 1 : 0.55;
        const a = (Math.PI / 8) * i - Math.PI / 2;
        return `${i === 0 ? 'M' : 'L'}${f(radius * Math.cos(a))} ${f(radius * Math.sin(a))}`;
      }).join(' ')} Z"/>`;
  }
}

/** One glossy game tile with its motif, as a standalone SVG of the given size. */
export function tileSvg(kind: TileKind, size: number): string {
  const shades = TILE_SHADES[kind];
  const s = 100;
  const h = s / 2;
  const id = `t-${kind}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="-56 -56 112 120">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${shades.light}"/><stop offset="1" stop-color="${shades.base}"/></linearGradient></defs>
  <rect x="${-h}" y="${-h + 8}" width="${s}" height="${s}" rx="22" fill="${shades.side}"/>
  <rect x="${-h}" y="${-h}" width="${s}" height="${s}" rx="22" fill="url(#${id})"/>
  <rect x="${-h + 7}" y="${-h + 7}" width="${s - 14}" height="${s - 14}" rx="16" fill="none" stroke="${shades.rim}" stroke-opacity="0.7" stroke-width="3"/>
  <g fill="${C.white}">${motif(kind, 30)}</g>
  <ellipse cx="${-h * 0.42}" cy="${-h * 0.56}" rx="${h * 0.42}" ry="${h * 0.16}" transform="rotate(-28 ${-h * 0.42} ${-h * 0.56})" fill="${C.white}" opacity="0.45"/>
</svg>`;
}
