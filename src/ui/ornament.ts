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
