/*
 * The app icon, drawn as SVG in the game's own visual language: a mosaic in the board's
 * navy frame with saffron beads, an Iznik star laid in glazed tesserae, and one glossy
 * tile with its rosette being set into place. Layers are kept apart so the Android adaptive
 * icon can use the background and the artwork separately.
 */

const C = {
  navy: '#1c2541',
  navyDeep: '#111833',
  cobalt: '#2448a2',
  cobaltLight: '#3d6fe0',
  turquoise: '#1f9e99',
  coral: '#cf4630',
  saffron: '#e2a038',
  gold: '#f2c35a',
  cream: '#f6ecd6',
  grout: '#cdbb95',
  white: '#fffdf7',
} as const;

const SIZE = 1024;

/** One row per line, one letter per tessera: an Iznik star, gold at its heart. */
const PATTERN = ['SWTWS', 'WTCTW', 'TCSCT', 'WTCTW', 'SWTWS'];
const GRID = PATTERN.length;
const FILL: Record<string, readonly [string, string]> = {
  S: [C.gold, C.saffron],
  W: [C.white, C.cream],
  B: [C.cobaltLight, C.cobalt],
  T: ['#33c2bb', C.turquoise],
  C: ['#e8674d', C.coral],
};

/** Deterministic wobble so the tesserae look hand-laid. */
const wobble = (i: number, k: number): number => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v) - 0.5;
};

function background(): string {
  const stars: string[] = [];
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 7; x++) {
      const cx = 74 + x * 146 + (y % 2) * 73;
      const cy = 74 + y * 146;
      stars.push(`<use href="#bgstar" x="${cx}" y="${cy}"/>`);
    }
  }
  return `
  <defs>
    <radialGradient id="bg" cx="50%" cy="36%" r="78%">
      <stop offset="0" stop-color="#4b7cf0"/>
      <stop offset="0.42" stop-color="${C.cobalt}"/>
      <stop offset="1" stop-color="${C.navyDeep}"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="46%" r="50%">
      <stop offset="0" stop-color="${C.gold}" stop-opacity="0.45"/>
      <stop offset="1" stop-color="${C.gold}" stop-opacity="0"/>
    </radialGradient>
    <path id="bgstar" d="M0 -16 L4.6 -4.6 L16 0 L4.6 4.6 L0 16 L-4.6 4.6 L-16 0 L-4.6 -4.6 Z"/>
  </defs>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#bg)"/>
  <g fill="${C.white}" opacity="0.07">${stars.join('')}</g>
  <circle cx="512" cy="470" r="470" fill="url(#glow)"/>`;
}

function plate(): string {
  const x = 172;
  const y = 132;
  const size = 640;
  const border = 58;
  const inner = size - border * 2;
  const cell = inner / GRID;
  const tessera = cell * 0.88;
  const beads: string[] = [];
  for (let i = 0; i <= GRID * 2; i++) {
    const p = border + (cell / 2) * i;
    for (const [bx, by] of [
      [x + p, y + border * 0.42],
      [x + p, y + size - border * 0.42],
      [x + border * 0.42, y + p],
      [x + size - border * 0.42, y + p],
    ]) {
      beads.push(`<circle cx="${bx}" cy="${by}" r="8"/>`);
    }
  }
  const cells: string[] = [];
  PATTERN.forEach((row, r) => {
    [...row].forEach((key, c) => {
      const i = r * GRID + c;
      const [light, dark] = FILL[key]!;
      const cx = x + border + cell * (c + 0.5) + wobble(i, 1) * 6;
      const cy = y + border + cell * (r + 0.5) + wobble(i, 2) * 6;
      const tilt = wobble(i, 3) * 6;
      const h = tessera / 2;
      cells.push(`
      <g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${tilt.toFixed(1)})">
        <rect x="${-h}" y="${-h}" width="${tessera}" height="${tessera}" rx="16" fill="${dark}"/>
        <rect x="${-h}" y="${-h}" width="${tessera}" height="${tessera - 10}" rx="16" fill="${light}"/>
        <ellipse cx="${-h * 0.32}" cy="${-h * 0.42}" rx="${h * 0.42}" ry="${h * 0.2}" transform="rotate(-30 ${-h * 0.32} ${-h * 0.42})" fill="${C.white}" opacity="0.45"/>
      </g>`);
    });
  });
  return `
  <g>
    <rect x="${x + 6}" y="${y + 22}" width="${size}" height="${size}" rx="76" fill="${C.navyDeep}" opacity="0.45"/>
    <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="76" fill="${C.navy}"/>
    <rect x="${x + border * 0.42}" y="${y + border * 0.42}" width="${size - border * 0.84}" height="${size - border * 0.84}" rx="60" fill="none" stroke="${C.turquoise}" stroke-width="10"/>
    <g fill="${C.gold}">${beads.join('')}</g>
    <rect x="${x + border}" y="${y + border}" width="${inner}" height="${inner}" rx="10" fill="${C.grout}"/>
    ${cells.join('')}
  </g>`;
}

/** The glossy game tile with its rosette, tipped as it is pressed into the mosaic. */
function heroTile(): string {
  const s = 300;
  const h = s / 2;
  const r = 0.36 * s;
  // The coral tile's rosette, as the game paints it (src/ui/art/motifs.ts), at radius r.
  const rosette = Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 4) * i;
    return `<circle cx="${(Math.cos(a) * r * 0.58).toFixed(1)}" cy="${(Math.sin(a) * r * 0.58).toFixed(1)}" r="${(r * 0.3).toFixed(1)}"/>`;
  }).join('');
  return `
  <defs>
    <linearGradient id="tileFace" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#ef7055"/>
      <stop offset="1" stop-color="#c63d28"/>
    </linearGradient>
    <filter id="drop" x="-30%" y="-30%" width="160%" height="170%">
      <feDropShadow dx="0" dy="26" stdDeviation="22" flood-color="${C.navyDeep}" flood-opacity="0.55"/>
    </filter>
  </defs>
  <g transform="translate(708 724) rotate(11)" filter="url(#drop)">
    <rect x="${-h}" y="${-h + 24}" width="${s}" height="${s}" rx="64" fill="#7f2618"/>
    <rect x="${-h}" y="${-h}" width="${s}" height="${s}" rx="64" fill="url(#tileFace)"/>
    <rect x="${-h + 22}" y="${-h + 22}" width="${s - 44}" height="${s - 44}" rx="46" fill="none" stroke="#ffb3a1" stroke-opacity="0.75" stroke-width="9"/>
    <g fill="${C.white}">${rosette}</g>
    <circle r="${(r * 0.26).toFixed(1)}" fill="#d9503a"/>
    <ellipse cx="${-h * 0.42}" cy="${-h * 0.56}" rx="${h * 0.42}" ry="${h * 0.17}" transform="rotate(-28 ${-h * 0.42} ${-h * 0.56})" fill="${C.white}" opacity="0.5"/>
  </g>`;
}

function sparkles(): string {
  const star = (x: number, y: number, r: number, color: string): string =>
    `<path d="M${x} ${y - r} Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y} Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r} Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y} Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r} Z" fill="${color}"/>`;
  return [
    star(900, 548, 34, C.white),
    star(528, 642, 22, C.gold),
    star(118, 864, 18, C.white),
  ].join('');
}

export type IconLayer = 'full' | 'background' | 'foreground';

/**
 * The icon at 1024x1024. `full` is square, full bleed: the stores and launchers round the
 * corners themselves. `rounded` adds the corner for places that show the file as is (web).
 */
export function iconSvg(layer: IconLayer = 'full', options: { rounded?: boolean } = {}): string {
  const art = `${plate()}${heroTile()}${sparkles()}`;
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
