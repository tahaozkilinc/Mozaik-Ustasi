import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import opentype from 'opentype.js';

/*
 * The app icon, drawn as SVG in the game's own visual language: one small mosaic, an Iznik
 * tulip laid in 7x7 big glazed tiles on a cream ground inside a gold frame, with the name set
 * underneath. Few, large tiles keep it readable at home-screen size. The lettering is turned
 * into outlines so the icon looks the same wherever it is drawn. Layers are kept apart so
 * the Android adaptive icon can use the background and the artwork separately.
 */

const C = {
  navy: '#1c2541',
  navyDeep: '#0e1634',
  cobalt: '#2448a2',
  turquoise: '#1f9e99',
  gold: '#f2c35a',
  goldLight: '#ffe7a0',
  goldDark: '#b9801f',
  grout: '#d9c8a2',
  white: '#fffdf7',
} as const;

const SIZE = 1024;

/**
 * The mosaic: an Iznik tulip with a saffron vein, its stem and two leaves. One letter per
 * tile: c coral, s saffron, g green, '.' the cream ground.
 */
const TULIP = ['.c.c.c.', '.ccscc.', '.ccscc.', '..ccc..', '.g.g.g.', '..ggg..', '...g...'];
const LETTER: Readonly<Record<string, string>> = {
  c: 'coral',
  s: 'saffron',
  g: 'green',
  '.': 'ground',
};

/** Face (light, base) and side colour of each tile, as the game shades them. */
const GLAZE: Record<string, { light: string; base: string; side: string }> = {
  coral: { light: '#f47c60', base: '#c63d28', side: '#7a2214' },
  saffron: { light: '#f8cd6c', base: '#e2a038', side: '#93600f' },
  green: { light: '#63b979', base: '#3f8a55', side: '#224f31' },
  ground: { light: '#fffbf2', base: '#efe2c4', side: '#c4ad80' },
};

const f1 = (n: number): string => n.toFixed(1);

/** Cobalt sky with soft light rays from behind the mosaic. */
function background(): string {
  const rays: string[] = [];
  const count = 18;
  for (let i = 0; i < count; i++) {
    const a0 = (Math.PI * 2 * i) / count;
    const a1 = a0 + Math.PI / count;
    rays.push(
      `<path d="M512 400 L${f1(512 + Math.cos(a0) * 1400)} ${f1(400 + Math.sin(a0) * 1400)} L${f1(512 + Math.cos(a1) * 1400)} ${f1(400 + Math.sin(a1) * 1400)} Z"/>`,
    );
  }
  return `
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="78%">
      <stop offset="0" stop-color="#3d6fe0"/>
      <stop offset="0.5" stop-color="#1d3a8f"/>
      <stop offset="1" stop-color="#0b1640"/>
    </radialGradient>
    <radialGradient id="bgGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#9cc0ff" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#9cc0ff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#bg)"/>
  <g fill="#ffffff" opacity="0.05">${rays.join('')}</g>
  <circle cx="512" cy="400" r="470" fill="url(#bgGlow)"/>`;
}

/** The mosaic in its gold frame, the frame's top-left corner at (x, y). */
function panel(x: number, y: number, size: number): string {
  const n = TULIP.length;
  const border = size * 0.08;
  const inner = size - border * 2;
  const cell = inner / n;
  const tile = cell * 0.88;
  const radius = tile * 0.2;
  const lip = tile * 0.1;
  const gradients = Object.entries(GLAZE)
    .map(
      ([name, g]) =>
        `<linearGradient id="glaze-${name}" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${g.light}"/><stop offset="1" stop-color="${g.base}"/></linearGradient>`,
    )
    .join('');
  const tiles: string[] = [];
  TULIP.forEach((row, r) => {
    [...row].forEach((letter, c) => {
      const name = LETTER[letter]!;
      const glaze = GLAZE[name]!;
      const tx = x + border + c * cell + (cell - tile) / 2;
      const ty = y + border + r * cell + (cell - tile) / 2 - lip / 2;
      const shine = name === 'ground' ? 0.3 : 0.5;
      tiles.push(
        `<rect x="${f1(tx)}" y="${f1(ty + lip)}" width="${f1(tile)}" height="${f1(tile)}" rx="${f1(radius)}" fill="${glaze.side}"/>` +
          `<rect x="${f1(tx)}" y="${f1(ty)}" width="${f1(tile)}" height="${f1(tile)}" rx="${f1(radius)}" fill="url(#glaze-${name})"/>` +
          `<ellipse cx="${f1(tx + tile * 0.34)}" cy="${f1(ty + tile * 0.25)}" rx="${f1(tile * 0.24)}" ry="${f1(tile * 0.09)}" transform="rotate(-28 ${f1(tx + tile * 0.34)} ${f1(ty + tile * 0.25)})" fill="#ffffff" opacity="${shine}"/>`,
      );
    });
  });
  const round = size * 0.12;
  const band = border * 0.22;
  return `
  <defs>
    ${gradients}
    <linearGradient id="frameGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.goldLight}"/>
      <stop offset="0.5" stop-color="${C.gold}"/>
      <stop offset="1" stop-color="${C.goldDark}"/>
    </linearGradient>
    <filter id="panelShadow" x="-20%" y="-20%" width="140%" height="150%">
      <feGaussianBlur stdDeviation="16"/>
    </filter>
  </defs>
  <rect x="${x}" y="${y + size * 0.07}" width="${size}" height="${size}" rx="${round}" fill="#030817" opacity="0.5" filter="url(#panelShadow)"/>
  <rect x="${x}" y="${y + size * 0.033}" width="${size}" height="${size}" rx="${round}" fill="${C.goldDark}"/>
  <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${round}" fill="url(#frameGold)"/>
  <rect x="${f1(x + border * 0.36)}" y="${f1(y + border * 0.36)}" width="${f1(size - border * 0.72)}" height="${f1(size - border * 0.72)}" rx="${f1(round * 0.78)}" fill="none" stroke="#fff6d8" stroke-width="4" opacity="0.7"/>
  <rect x="${f1(x + border - band)}" y="${f1(y + border - band)}" width="${f1(inner + band * 2)}" height="${f1(inner + band * 2)}" rx="${f1(round * 0.5)}" fill="${C.cobalt}"/>
  <rect x="${f1(x + border)}" y="${f1(y + border)}" width="${f1(inner)}" height="${f1(inner)}" rx="${f1(round * 0.4)}" fill="${C.grout}"/>
  ${tiles.join('')}
  <path d="M${x + 30} ${f1(y + size * 0.36)} L${f1(x + size * 0.36)} ${y + 30} L${f1(x + size * 0.5)} ${y + 30} L${x + 30} ${f1(y + size * 0.5)} Z" fill="#ffffff" opacity="0.12"/>`;
}

function sparkles(points: readonly (readonly [number, number, number])[]): string {
  return points
    .map(
      ([x, y, r], i) =>
        `<path d="M${x} ${y - r} Q${x + r * 0.14} ${y - r * 0.14} ${x + r} ${y} Q${x + r * 0.14} ${y + r * 0.14} ${x} ${y + r} Q${x - r * 0.14} ${y + r * 0.14} ${x - r} ${y} Q${x - r * 0.14} ${y - r * 0.14} ${x} ${y - r} Z" fill="${i % 2 ? C.gold : C.white}"/>`,
    )
    .join('');
}

let font: opentype.Font | null = null;

/** "Mozaik Master" in Lilita One as outlines, centred on x, outlined like a game title. */
function wordmark(centre: number, baseline: number, maxWidth: number, maxSize: number): string {
  // A copy of exactly the file's bytes: a Buffer can sit inside a larger shared block.
  font ??= opentype.parse(
    new Uint8Array(
      readFileSync(
        resolve('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff'),
      ),
    ).buffer,
  );
  const first = 'Mozaik';
  const second = 'Master';
  const gap = 0.22;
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
    <linearGradient id="wordWhite" x1="0" y1="0" x2="0" y2="1"><stop offset="0.3" stop-color="#ffffff"/><stop offset="1" stop-color="#e9dcc0"/></linearGradient>
    <linearGradient id="wordGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0.2" stop-color="${C.goldLight}"/><stop offset="0.75" stop-color="${C.gold}"/><stop offset="1" stop-color="#e19a2c"/></linearGradient>
    <filter id="wordShadow" x="-10%" y="-40%" width="120%" height="190%">
      <feDropShadow dx="0" dy="${f1(size * 0.07)}" stdDeviation="${f1(size * 0.05)}" flood-color="#050a1c" flood-opacity="0.55"/>
    </filter>
  </defs>
  <g filter="url(#wordShadow)" stroke="${C.navyDeep}" stroke-width="${f1(size * 0.13)}" stroke-linejoin="round" paint-order="stroke">
    <path d="${a}" fill="url(#wordWhite)"/>
    <path d="${b}" fill="url(#wordGold)"/>
  </g>`;
}

/** The labelled art: the mosaic above, the name below. */
const labelled = (): string =>
  `${panel(174, 64, 676)}${sparkles([
    [872, 92, 34],
    [150, 720, 22],
    [890, 736, 16],
  ])}${wordmark(512, 930, 860, 150)}`;

/** The mark alone, for places that already print the name beside it. */
const markOnly = (): string =>
  `${panel(152, 132, 720)}${sparkles([
    [892, 118, 36],
    [128, 858, 22],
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
