import { mix } from '../../theme';

/*
 * Trees and plants, each drawn standing on (x, y) at size s (its height in px). Far ones
 * are flat silhouettes in one colour; near ones get a lit side, since the sun is always
 * to the right.
 */

export type Plant =
  | 'cypress'
  | 'poplar'
  | 'olive'
  | 'pine'
  | 'palm'
  | 'cherry'
  | 'agave'
  | 'willow'
  | 'eucalyptus'
  | 'plane'
  | 'jacaranda'
  | 'cedar';

const f = (n: number): string => n.toFixed(1);

/** Clip ids must be unique on the page, where several worlds can be drawn at once. */
let serial = 0;

/** Flat far silhouette of one plant. */
export function plantSilhouette(kind: Plant, x: number, y: number, s: number): string {
  switch (kind) {
    case 'cypress':
    case 'poplar': {
      const w = s * (kind === 'cypress' ? 0.16 : 0.22);
      return `M${f(x)} ${f(y - s)} Q${f(x + w * 1.3)} ${f(y - s * 0.45)} ${f(x + w * 0.5)} ${f(y)} H${f(x - w * 0.5)} Q${f(x - w * 1.3)} ${f(y - s * 0.45)} ${f(x)} ${f(y - s)} Z`;
    }
    case 'pine':
    case 'cedar': {
      const w = s * (kind === 'pine' ? 0.62 : 0.5);
      const top = y - s;
      return (
        `M${f(x - s * 0.04)} ${f(y)} V${f(top + s * 0.35)} H${f(x + s * 0.04)} V${f(y)} Z ` +
        `M${f(x - w)} ${f(top + s * 0.4)} Q${f(x - w * 0.6)} ${f(top)} ${f(x)} ${f(top + s * 0.06)} Q${f(x + w * 0.7)} ${f(top)} ${f(x + w)} ${f(top + s * 0.38)} Z`
      );
    }
    case 'palm': {
      const top = y - s;
      const fronds = [-150, -110, -70, -30, 10]
        .map((deg) => {
          const a = (deg * Math.PI) / 180;
          const ex = x + Math.cos(a) * s * 0.42;
          const ey = top + Math.sin(a) * s * 0.3 + s * 0.16;
          return `M${f(x)} ${f(top)} Q${f(x + Math.cos(a) * s * 0.26)} ${f(top + Math.sin(a) * s * 0.3 - s * 0.08)} ${f(ex)} ${f(ey)} L${f(ex - 0.8)} ${f(ey - 1.2)} Q${f(x + Math.cos(a) * s * 0.2)} ${f(top + Math.sin(a) * s * 0.24 - s * 0.1)} ${f(x)} ${f(top - 0.6)} Z`;
        })
        .join(' ');
      return `M${f(x - s * 0.025)} ${f(y)} Q${f(x + s * 0.06)} ${f(y - s * 0.5)} ${f(x - s * 0.01)} ${f(top)} H${f(x + s * 0.04)} Q${f(x + s * 0.11)} ${f(y - s * 0.5)} ${f(x + s * 0.025)} ${f(y)} Z ${fronds}`;
    }
    case 'agave': {
      const leaves = [-80, -55, -30, -10, 10, 30, 55, 80]
        .map((deg) => {
          const a = ((deg - 90) * Math.PI) / 180;
          const len = s * (1 - Math.abs(deg) / 160);
          return `M${f(x - s * 0.05)} ${f(y)} L${f(x + Math.cos(a) * len)} ${f(y + Math.sin(a) * len)} L${f(x + s * 0.05)} ${f(y)} Z`;
        })
        .join(' ');
      return leaves;
    }
    case 'willow': {
      const w = s * 0.5;
      return (
        `M${f(x - s * 0.04)} ${f(y)} V${f(y - s * 0.5)} H${f(x + s * 0.04)} V${f(y)} Z ` +
        `M${f(x - w)} ${f(y - s * 0.15)} Q${f(x - w * 1.1)} ${f(y - s)} ${f(x)} ${f(y - s)} Q${f(x + w * 1.1)} ${f(y - s)} ${f(x + w)} ${f(y - s * 0.15)} Q${f(x)} ${f(y - s * 0.4)} ${f(x - w)} ${f(y - s * 0.15)} Z`
      );
    }
    case 'eucalyptus': {
      const w = s * 0.24;
      return (
        `M${f(x - s * 0.03)} ${f(y)} V${f(y - s * 0.55)} H${f(x + s * 0.03)} V${f(y)} Z ` +
        `M${f(x)} ${f(y - s)} Q${f(x + w * 1.6)} ${f(y - s * 0.7)} ${f(x + w)} ${f(y - s * 0.35)} Q${f(x)} ${f(y - s * 0.45)} ${f(x - w)} ${f(y - s * 0.38)} Q${f(x - w * 1.5)} ${f(y - s * 0.72)} ${f(x)} ${f(y - s)} Z`
      );
    }
    case 'olive':
    case 'plane':
    case 'cherry':
    case 'jacaranda': {
      const r = s * (kind === 'olive' ? 0.36 : 0.42);
      const cy = y - s + r;
      return (
        `M${f(x - s * 0.04)} ${f(y)} V${f(cy)} H${f(x + s * 0.04)} V${f(y)} Z ` +
        `M${f(x - r)} ${f(cy + r * 0.2)} A${f(r * 0.62)} ${f(r * 0.6)} 0 0 1 ${f(x - r * 0.3)} ${f(cy - r * 0.7)} ` +
        `A${f(r * 0.7)} ${f(r * 0.66)} 0 0 1 ${f(x + r * 0.6)} ${f(cy - r * 0.5)} ` +
        `A${f(r * 0.56)} ${f(r * 0.56)} 0 0 1 ${f(x + r)} ${f(cy + r * 0.3)} ` +
        `Q${f(x)} ${f(cy + r * 0.62)} ${f(x - r)} ${f(cy + r * 0.2)} Z`
      );
    }
  }
}

/** A row of far plants along a line: one path, one colour. */
export function plantRow(
  kind: Plant,
  points: readonly (readonly [number, number, number])[],
  color: string,
  opacity = 1,
): string {
  if (points.length === 0) return '';
  const d = points.map(([x, y, s]) => plantSilhouette(kind, x, y, s)).join(' ');
  return `<path d="${d}" fill="${color}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;
}

/** Overlapping lobes of a broad-leaved crown, as one path. */
function crown(x: number, cy: number, r: number, lobes: number, seed: number): string {
  let d = '';
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + seed;
    const k = 0.45 + ((i * 7 + seed * 13) % 5) * 0.06;
    const lx = x + Math.cos(a) * r * 0.52;
    const ly = cy + Math.sin(a) * r * 0.4;
    const lr = r * k;
    d += `M${f(lx - lr)} ${f(ly)} a${f(lr)} ${f(lr)} 0 1 0 ${f(lr * 2)} 0 a${f(lr)} ${f(lr)} 0 1 0 ${f(-lr * 2)} 0 `;
  }
  d += `M${f(x - r * 0.62)} ${f(cy)} a${f(r * 0.62)} ${f(r * 0.62)} 0 1 0 ${f(r * 1.24)} 0 a${f(r * 0.62)} ${f(r * 0.62)} 0 1 0 ${f(-r * 1.24)} 0`;
  return d;
}

const BROAD: ReadonlySet<Plant> = new Set(['olive', 'plane', 'cherry', 'jacaranda', 'willow']);

/**
 * A near plant with depth: shaded crown, a lit side toward the sun on the right, a few
 * darker hollows, and blossoms where the tree flowers.
 */
export function plantNear(
  kind: Plant,
  x: number,
  y: number,
  s: number,
  body: string,
  light: string,
  blossom?: string,
): string {
  const dark = mix(body, '#101a33', 0.3);
  if (BROAD.has(kind)) {
    const r = s * (kind === 'olive' ? 0.34 : 0.4);
    const cy = y - s + r * 1.05;
    const trunkColor = mix(dark, '#5a4632', 0.5);
    const trunk =
      `<path d="M${f(x - s * 0.04)} ${f(y)} Q${f(x - s * 0.02)} ${f(cy + r * 0.6)} ${f(x - r * 0.35)} ${f(cy + r * 0.1)} ` +
      `M${f(x + s * 0.03)} ${f(y)} Q${f(x + s * 0.02)} ${f(cy + r * 0.5)} ${f(x + r * 0.4)} ${f(cy)}" stroke="${trunkColor}" stroke-width="${f(s * 0.03)}" fill="none" stroke-linecap="round"/>` +
      `<path d="M${f(x - s * 0.045)} ${f(y)} L${f(x - s * 0.025)} ${f(cy + r * 0.4)} H${f(x + s * 0.025)} L${f(x + s * 0.045)} ${f(y)} Z" fill="${trunkColor}"/>`;
    const seed = (Math.round(x) % 7) * 0.7;
    const main = crown(x, cy, r, 7, seed);
    const lit = crown(x + r * 0.22, cy - r * 0.2, r * 0.68, 5, seed + 1);
    const hollow = crown(x - r * 0.3, cy + r * 0.3, r * 0.45, 4, seed + 2);
    const droop =
      kind === 'willow'
        ? Array.from({ length: 9 }, (_, i) => {
            const sx = x - r + (i * r * 2) / 8;
            return `M${f(sx)} ${f(cy)} q${f(r * 0.05)} ${f(r * 0.6)} ${f(-r * 0.04)} ${f(r * 1.1)}`;
          }).join(' ')
        : '';
    let flowers = '';
    if (blossom) {
      flowers = Array.from({ length: 26 }, (_, i) => {
        const a = i * 2.39996;
        const d = r * Math.sqrt((i + 0.5) / 26) * 0.95;
        return `<circle cx="${f(x + Math.cos(a) * d)}" cy="${f(cy + Math.sin(a) * d * 0.78)}" r="${f(s * 0.028)}" fill="${blossom}"/>`;
      }).join('');
    }
    return (
      trunk +
      `<path d="${main}" fill="${body}"/>` +
      `<path d="${hollow}" fill="${dark}" opacity="0.45"/>` +
      `<path d="${lit}" fill="${light}" opacity="0.5"/>` +
      (droop
        ? `<path d="${droop}" stroke="${body}" stroke-width="${f(s * 0.018)}" fill="none"/>`
        : '') +
      flowers
    );
  }
  if (kind === 'pine' || kind === 'cedar') return pineNear(kind, x, y, s, body, light, dark);
  if (kind === 'palm') return palmNear(x, y, s, body, light, dark);
  const base = plantSilhouette(kind, x, y, s);
  const clipId = `plant${++serial}`;
  const lit = plantSilhouette(kind, x + s * 0.08, y - s * 0.02, s * 0.94);
  return (
    `<path d="${base}" fill="${body}"/>` +
    `<clipPath id="${clipId}"><path d="${base}"/></clipPath>` +
    `<g clip-path="url(#${clipId})"><path d="${lit}" transform="translate(${f(s * 0.1)} 0)" fill="${light}" opacity="0.42"/></g>`
  );
}

/** A cloud-pad pine (or a tiered cedar) on a leaning trunk, as on screens and in gardens. */
function pineNear(
  kind: 'pine' | 'cedar',
  x: number,
  y: number,
  s: number,
  body: string,
  light: string,
  dark: string,
): string {
  const trunk = mix(dark, '#5a4632', 0.55);
  const lean = kind === 'pine' ? s * 0.12 : 0;
  const top = y - s;
  const pads =
    kind === 'pine'
      ? [
          { t: 0.08, dx: 0.02, w: 0.26 },
          { t: 0.3, dx: -0.16, w: 0.3 },
          { t: 0.34, dx: 0.2, w: 0.24 },
          { t: 0.55, dx: -0.04, w: 0.36 },
        ]
      : [
          { t: 0.06, dx: 0, w: 0.12 },
          { t: 0.28, dx: 0, w: 0.22 },
          { t: 0.5, dx: 0, w: 0.32 },
          { t: 0.72, dx: 0, w: 0.4 },
        ];
  let out =
    `<path d="M${f(x - s * 0.04)} ${f(y)} Q${f(x + lean * 0.2)} ${f(y - s * 0.5)} ${f(x + lean)} ${f(top + s * 0.1)} ` +
    `L${f(x + lean + s * 0.03)} ${f(top + s * 0.12)} Q${f(x + lean * 0.3 + s * 0.06)} ${f(y - s * 0.5)} ${f(x + s * 0.05)} ${f(y)} Z" fill="${trunk}"/>`;
  for (const pad of pads) {
    const cx = x + lean * (1 - pad.t) + pad.dx * s;
    const cy = top + pad.t * s;
    const w = pad.w * s;
    const hgt = w * (kind === 'pine' ? 0.34 : 0.5);
    // A branch reaching each pad.
    out += `<path d="M${f(x + lean * (1 - pad.t))} ${f(cy + hgt)} L${f(cx)} ${f(cy + hgt * 0.4)}" stroke="${trunk}" stroke-width="${f(s * 0.02)}"/>`;
    const shape =
      kind === 'pine'
        ? `M${f(cx - w)} ${f(cy + hgt * 0.5)} Q${f(cx - w * 0.9)} ${f(cy - hgt * 0.6)} ${f(cx - w * 0.3)} ${f(cy - hgt * 0.55)} Q${f(cx)} ${f(cy - hgt * 1.1)} ${f(cx + w * 0.35)} ${f(cy - hgt * 0.6)} Q${f(cx + w)} ${f(cy - hgt * 0.5)} ${f(cx + w)} ${f(cy + hgt * 0.5)} Z`
        : `M${f(cx - w)} ${f(cy + hgt * 0.5)} L${f(cx)} ${f(cy - hgt * 0.7)} L${f(cx + w)} ${f(cy + hgt * 0.5)} Z`;
    out += `<path d="${shape}" fill="${body}"/>`;
    out += `<path d="M${f(cx - w * 0.2)} ${f(cy - hgt * 0.1)} Q${f(cx + w * 0.3)} ${f(cy - hgt * 0.75)} ${f(cx + w * 0.9)} ${f(cy + hgt * 0.2)} L${f(cx + w * 0.6)} ${f(cy + hgt * 0.1)} Z" fill="${light}" opacity="0.5"/>`;
    out += `<path d="M${f(cx - w)} ${f(cy + hgt * 0.5)} H${f(cx + w)}" stroke="${dark}" stroke-width="${f(s * 0.025)}" opacity="0.5"/>`;
  }
  return out;
}

/** A date palm with a ringed trunk and a full crown of feathered fronds. */
function palmNear(
  x: number,
  y: number,
  s: number,
  body: string,
  light: string,
  dark: string,
): string {
  const top = y - s;
  const bend = s * 0.08;
  const trunk = mix(dark, '#7a5a3c', 0.6);
  let out =
    `<path d="M${f(x - s * 0.035)} ${f(y)} Q${f(x + bend)} ${f(y - s * 0.55)} ${f(x + bend * 0.6 - s * 0.015)} ${f(top)} ` +
    `H${f(x + bend * 0.6 + s * 0.025)} Q${f(x + bend + s * 0.045)} ${f(y - s * 0.55)} ${f(x + s * 0.035)} ${f(y)} Z" fill="${trunk}"/>`;
  // Rings up the trunk.
  for (let k = 1; k < 14; k++) {
    const t = k / 14;
    const ty = y - s * t;
    const tx = x + bend * 1.6 * t * (1 - t) * 1.2 + bend * 0.6 * t * t;
    out += `<path d="M${f(tx - s * 0.03)} ${f(ty)} q${f(s * 0.03)} ${f(s * 0.012)} ${f(s * 0.06)} 0" stroke="${dark}" stroke-width="${f(Math.max(0.6, s * 0.006))}" fill="none" opacity="0.6"/>`;
  }
  const cx = x + bend * 0.6;
  const fronds = [-168, -140, -112, -84, -62, -36, -10, 14, 194, 166]
    .map((deg, i) => {
      const a = (deg * Math.PI) / 180;
      const len = s * (0.36 + (i % 3) * 0.04);
      const ex = cx + Math.cos(a) * len;
      const ey = top + Math.sin(a) * len * 0.55 + len * 0.42;
      const mx = cx + Math.cos(a) * len * 0.5;
      const my = top + Math.sin(a) * len * 0.5 - len * 0.12;
      const nx = -Math.sin(a) * s * 0.035;
      const ny = Math.cos(a) * s * 0.035;
      const fill = i % 2 === 0 ? body : mix(body, light, 0.35);
      return (
        `<path d="M${f(cx)} ${f(top)} Q${f(mx + nx)} ${f(my + ny)} ${f(ex)} ${f(ey)} Q${f(mx - nx)} ${f(my - ny)} ${f(cx)} ${f(top)} Z" fill="${fill}"/>` +
        `<path d="M${f(cx)} ${f(top)} Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}" stroke="${dark}" stroke-width="${f(s * 0.006)}" fill="none" opacity="0.5"/>`
      );
    })
    .join('');
  const dates = `<circle cx="${f(cx - s * 0.02)}" cy="${f(top + s * 0.04)}" r="${f(s * 0.025)}" fill="#a3542a"/><circle cx="${f(cx + s * 0.025)}" cy="${f(top + s * 0.05)}" r="${f(s * 0.022)}" fill="#8c4523"/>`;
  return out + fronds + dates;
}

/**
 * A tree for a grove on a distant hill, as two paths: its body, and the side the sun
 * (always to the right) lights. Fuller than a flat silhouette, still cheap to draw.
 */
export function groveTree(
  kind: Plant,
  x: number,
  y: number,
  s: number,
  seed: number,
): { body: string; light: string } {
  const trunk = (top: number, w: number): string =>
    `M${f(x - w)} ${f(y)} L${f(x - w * 0.6)} ${f(top)} H${f(x + w * 0.6)} L${f(x + w)} ${f(y)} Z `;
  switch (kind) {
    case 'cypress':
    case 'poplar': {
      const w = s * (kind === 'cypress' ? 0.17 : 0.23);
      const body = `M${f(x)} ${f(y - s)} C${f(x + w * 1.5)} ${f(y - s * 0.6)} ${f(x + w * 1.1)} ${f(y - s * 0.12)} ${f(x + w * 0.45)} ${f(y)} H${f(x - w * 0.45)} C${f(x - w * 1.1)} ${f(y - s * 0.12)} ${f(x - w * 1.5)} ${f(y - s * 0.6)} ${f(x)} ${f(y - s)} Z`;
      const light = `M${f(x + w * 0.05)} ${f(y - s * 0.92)} C${f(x + w * 1.3)} ${f(y - s * 0.6)} ${f(x + w)} ${f(y - s * 0.2)} ${f(x + w * 0.4)} ${f(y - s * 0.06)} C${f(x + w * 0.5)} ${f(y - s * 0.4)} ${f(x + w * 0.45)} ${f(y - s * 0.7)} ${f(x + w * 0.05)} ${f(y - s * 0.92)} Z`;
      return { body, light };
    }
    case 'cedar': {
      // Three tiers of a conifer.
      let body = trunk(y - s * 0.2, s * 0.05);
      let light = '';
      for (let i = 0; i < 3; i++) {
        const top = y - s + i * s * 0.24;
        const half = s * (0.2 + i * 0.1);
        const foot = top + s * 0.36;
        body += `M${f(x)} ${f(top)} L${f(x + half)} ${f(foot)} Q${f(x)} ${f(foot - s * 0.05)} ${f(x - half)} ${f(foot)} Z `;
        light += `M${f(x + s * 0.02)} ${f(top + s * 0.04)} L${f(x + half * 0.9)} ${f(foot - s * 0.01)} Q${f(x + half * 0.4)} ${f(foot - s * 0.04)} ${f(x + s * 0.06)} ${f(foot - s * 0.08)} Z `;
      }
      return { body, light };
    }
    case 'pine': {
      // A stone pine: a tall bare trunk under a broad, cloud-like canopy.
      const cy = y - s * 0.78;
      const rx = s * 0.5;
      let body = trunk(cy, s * 0.045);
      let light = '';
      const lobes = [
        [-0.62, 0.06, 0.3],
        [-0.25, -0.1, 0.38],
        [0.2, -0.12, 0.38],
        [0.6, 0.04, 0.3],
        [0, 0.08, 0.36],
      ] as const;
      for (const [dx, dy, r] of lobes) {
        const lx = x + dx * rx;
        const ly = cy + dy * s;
        const rr = r * s * 0.55;
        body += `M${f(lx - rr * 1.2)} ${f(ly)} a${f(rr * 1.2)} ${f(rr * 0.75)} 0 1 0 ${f(rr * 2.4)} 0 a${f(rr * 1.2)} ${f(rr * 0.75)} 0 1 0 ${f(-rr * 2.4)} 0 `;
      }
      for (const [dx, dy, r] of lobes.slice(1, 4)) {
        const lx = x + dx * rx + s * 0.05;
        const ly = cy + dy * s - s * 0.04;
        const rr = r * s * 0.36;
        light += `M${f(lx - rr * 1.2)} ${f(ly)} a${f(rr * 1.2)} ${f(rr * 0.7)} 0 1 0 ${f(rr * 2.4)} 0 a${f(rr * 1.2)} ${f(rr * 0.7)} 0 1 0 ${f(-rr * 2.4)} 0 `;
      }
      return { body, light };
    }
    case 'palm': {
      const top = y - s;
      const lean = (seed % 2 ? 1 : -1) * s * 0.08;
      let body = `M${f(x - s * 0.035)} ${f(y)} Q${f(x + lean * 0.2)} ${f(y - s * 0.5)} ${f(x + lean - s * 0.02)} ${f(top)} H${f(x + lean + s * 0.02)} Q${f(x + lean * 0.2 + s * 0.05)} ${f(y - s * 0.5)} ${f(x + s * 0.035)} ${f(y)} Z `;
      let light = '';
      const tx = x + lean;
      [-165, -130, -95, -60, -25, 8, 190].forEach((deg, i) => {
        const a = (deg * Math.PI) / 180;
        const len = s * (0.42 + ((i * 3 + seed) % 3) * 0.04);
        const ex = tx + Math.cos(a) * len;
        const ey = top + Math.sin(a) * len * 0.55 + len * 0.32;
        const mx = tx + Math.cos(a) * len * 0.5;
        const my = top + Math.sin(a) * len * 0.5 - len * 0.05;
        const wd = s * 0.07;
        const leaf = `M${f(tx)} ${f(top)} Q${f(mx)} ${f(my - wd)} ${f(ex)} ${f(ey)} Q${f(mx)} ${f(my + wd)} ${f(tx)} ${f(top + wd * 0.4)} Z `;
        body += leaf;
        if (Math.cos(a) > 0.2) light += leaf;
      });
      return { body, light };
    }
    case 'agave':
      return { body: plantSilhouette('agave', x, y, s), light: '' };
    case 'eucalyptus': {
      let body = trunk(y - s * 0.55, s * 0.035);
      const c = crown(x, y - s * 0.72, s * 0.3, 4, seed % 7);
      body += c;
      return { body, light: crown(x + s * 0.06, y - s * 0.78, s * 0.17, 3, (seed + 2) % 7) };
    }
    default: {
      // Broad-leaved: olive, plane, cherry, jacaranda, willow.
      const r = s * (kind === 'olive' ? 0.38 : 0.44);
      const cy = y - s + r * 0.95;
      const body = trunk(cy + r * 0.3, s * 0.045) + crown(x, cy, r, 5, seed % 7);
      const light = crown(x + r * 0.22, cy - r * 0.18, r * 0.55, 4, (seed + 3) % 7);
      return { body, light };
    }
  }
}
