import { PALETTE as P } from '../theme';

/** Shapes the city scenes are drawn from, in a 320 x 190 view box. */
export const W = 320;
export const H = 190;
export const GROUND = 158;
/** Marks a shape as open water so the finishing pass can give it ripples. */
export const WATER = 'data-water="1"';

export const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  extra = '',
): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
export const path = (d: string, fill: string, extra = ''): string =>
  `<path d="${d}" fill="${fill}" ${extra}/>`;
export const circle = (cx: number, cy: number, r: number, fill: string, extra = ''): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;

export const archWindow = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string = P.navy,
): string =>
  path(
    `M${x} ${y + h} V${y + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V${y + h} Z`,
    fill,
  );

export function crenels(x: number, y: number, w: number, count: number, fill: string): string {
  const step = w / (count * 2 - 1);
  return Array.from({ length: count }, (_, i) =>
    rect(x + i * step * 2, y - step, step, step, fill),
  ).join('');
}

/** The side of a block turned away from the sun (which is always to the upper right). */
export const shade = (x: number, y: number, w: number, h: number): string =>
  rect(x, y, w, h, P.navy, 'opacity="0.1"');

export function tower(x: number, y: number, w: number, h: number, fill: string = P.sand): string {
  return (
    rect(x, y, w, h, fill, `stroke="${P.sandDark}" stroke-width="1.2"`) +
    crenels(x, y, w, 3, fill) +
    shade(x + 0.6, y + 0.6, w * 0.28, h - 1.2) +
    archWindow(x + w / 2 - 3, y + 8, 6, 10)
  );
}

export function columns(
  x: number,
  count: number,
  gap: number,
  top: number,
  height: number,
  w = 5,
): string {
  return Array.from(
    { length: count },
    (_, i) =>
      rect(x + i * gap, top, w, height, P.white, `stroke="${P.sandDark}" stroke-width="1"`) +
      rect(x + i * gap - 1.5, top - 3, w + 3, 3, P.creamDeep) +
      rect(x + i * gap - 1.5, top + height, w + 3, 3, P.creamDeep),
  ).join('');
}

export function dome(cx: number, base: number, r: number, fill: string, finial = true): string {
  const ry = r * 0.95;
  return (
    path(`M${cx - r} ${base} A${r} ${ry} 0 0 1 ${cx + r} ${base} Z`, fill) +
    // Shadowed half and a glint of glaze where the light catches it.
    path(
      `M${cx - r} ${base} A${r} ${ry} 0 0 1 ${cx} ${base - ry} V${base} Z`,
      P.navy,
      'opacity="0.12"',
    ) +
    path(
      `M${cx + r * 0.25} ${base - ry * 0.86} A${r * 0.8} ${ry * 0.78} 0 0 1 ${cx + r * 0.74} ${base - ry * 0.4}`,
      'none',
      `stroke="${P.white}" stroke-width="${Math.max(1, r * 0.14)}" stroke-linecap="round" opacity="0.45"`,
    ) +
    (finial
      ? rect(cx - 0.8, base - r * 0.95 - 7, 1.6, 7, P.saffron) +
        circle(cx, base - r * 0.95 - 8, 1.8, P.saffron)
      : '')
  );
}

export function minaret(
  x: number,
  base: number,
  height: number,
  body: string,
  band: string,
): string {
  const w = 7;
  return (
    rect(x, base - height, w, height, body) +
    rect(x - 2, base - height * 0.62, w + 4, 3, band) +
    rect(x - 2, base - height * 0.88, w + 4, 3, band) +
    path(
      `M${x - 1} ${base - height} L${x + w / 2} ${base - height - 16} L${x + w + 1} ${base - height} Z`,
      P.cobalt,
    ) +
    circle(x + w / 2, base - height - 18, 1.6, P.saffron)
  );
}

export const tree = (x: number, y: number, r: number): string =>
  rect(x - 1.5, y, 3, r * 1.2, P.sandDark) +
  circle(x, y, r, P.green) +
  circle(x - r * 0.4, y - r * 0.3, r * 0.45, P.green, 'opacity="0.7"');

export const cypress = (x: number, y: number, h: number): string =>
  path(
    `M${x} ${y - h} Q${x + 6} ${y - h * 0.4} ${x + 3} ${y} H${x - 3} Q${x - 6} ${y - h * 0.4} ${x} ${y - h} Z`,
    P.green,
  );

export const flag = (x: number, y: number, color: string): string =>
  rect(x, y - 14, 1.5, 14, P.navy) +
  path(`M${x + 1.5} ${y - 14} L${x + 11} ${y - 11} L${x + 1.5} ${y - 8} Z`, color);

export const birds = (points: readonly (readonly [number, number])[]): string =>
  points
    .map(([x, y]) =>
      path(
        `M${x - 5} ${y} q2.5 -3 5 0 q2.5 -3 5 0`,
        'none',
        `stroke="${P.navy}" stroke-width="1.2" stroke-linecap="round"`,
      ),
    )
    .join('');

export function sailboat(x: number, y: number, w: number, sail: string): string {
  return (
    path(`M${x} ${y} H${x + w} L${x + w - 6} ${y + 8} H${x + 6} Z`, P.sandDark) +
    rect(x + w / 2 - 1, y - 18, 2, 18, P.navy) +
    path(`M${x + w / 2 + 1} ${y - 16} L${x + w / 2 + 13} ${y - 3} H${x + w / 2 + 1} Z`, sail)
  );
}

export function house(x: number, y: number, w: number, h: number, roof: string): string {
  return (
    rect(x, y, w, h, P.creamLight, `stroke="${P.sandDark}" stroke-width="1"`) +
    shade(x + 0.5, y + 0.5, w * 0.3, h - 1) +
    rect(x - 1.5, y - 3, w + 3, 3, roof) +
    rect(x - 1.5, y, w + 3, 1.6, P.navy, 'opacity="0.14"') +
    rect(x + w / 2 - 2.5, y + h - 8, 5, 8, P.navy)
  );
}
