import { mix, PALETTE as P } from '../../theme';
import type { Landmark } from './landscapes';
import { heightAt, type Ridge } from './terrain';

/*
 * Far landmarks: small silhouettes in the colour of the air they stand in, so they sit
 * in the distance. Each is drawn in units (u px) standing on a base point.
 */

export interface LandmarkContext {
  readonly width: number;
  readonly unit: number;
  /** Colour of a far silhouette and its lit side. */
  readonly color: string;
  readonly light: string;
  /** Ridge the landmark stands on, if any, and the water band. */
  readonly ridge?: Ridge;
  readonly waterTop?: number;
  readonly waterBottom?: number;
  /** x positions to keep clear (a sun, a column of UI) as [from, to]. */
  readonly avoid?: readonly (readonly [number, number])[];
  readonly seed: number;
  /** 0 by day, 1 at full dark: how much lamplight shows in windows and on walls. */
  readonly night?: number;
}

const LAMP = '#ffd98a';

/**
 * A lit window far away: a warm dot with a soft halo, drawn only after dark. Every few
 * windows one stays dark, as in a real town.
 */
function lamp(ctx: LandmarkContext, x: number, y: number, size: number, index: number): string {
  const night = ctx.night ?? 0;
  if (night < 0.35 || (ctx.seed + index) % 4 === 3) return '';
  const u = ctx.unit;
  const a = Math.min(1, (night - 0.35) / 0.4);
  return (
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(size * 2.6 * u)}" fill="${LAMP}" opacity="${(0.22 * a).toFixed(2)}"/>` +
    `<rect x="${f(x - (size * u) / 2)}" y="${f(y - size * 0.7 * u)}" width="${f(size * u)}" height="${f(size * 1.4 * u)}" fill="${LAMP}" opacity="${(0.95 * a).toFixed(2)}"/>`
  );
}

const f = (n: number): string => n.toFixed(1);
const fill = (d: string, color: string, extra = ''): string =>
  `<path d="${d}" fill="${color}" ${extra}/>`;

/** Spots across the width, kept out of the avoided bands. */
function spots(ctx: LandmarkContext, fractions: readonly number[]): number[] {
  return fractions
    .map((t) => t * ctx.width)
    .filter((x) => !(ctx.avoid ?? []).some(([a, b]) => x > a && x < b));
}

function onRidge(ctx: LandmarkContext, x: number): number {
  return ctx.ridge ? heightAt(ctx.ridge, x) : (ctx.waterTop ?? 0);
}

function sail(x: number, y: number, u: number, hull: string, cloth: string): string {
  return (
    fill(
      `M${f(x - 6 * u)} ${f(y)} H${f(x + 6 * u)} L${f(x + 4.5 * u)} ${f(y + 2 * u)} H${f(x - 4.5 * u)} Z`,
      hull,
    ) +
    fill(`M${f(x)} ${f(y - 0.4 * u)} V${f(y - 10 * u)} L${f(x + 5 * u)} ${f(y - 1 * u)} Z`, cloth) +
    fill(
      `M${f(x - 0.4 * u)} ${f(y - 0.4 * u)} V${f(y - 8 * u)} L${f(x - 4 * u)} ${f(y - 1 * u)} Z`,
      cloth,
      'opacity="0.8"',
    )
  );
}

function feluccaSail(x: number, y: number, u: number, hull: string, cloth: string): string {
  return (
    fill(`M${f(x - 6 * u)} ${f(y)} Q${f(x)} ${f(y + 2.4 * u)} ${f(x + 6 * u)} ${f(y)} Z`, hull) +
    fill(
      `M${f(x - 1 * u)} ${f(y)} L${f(x - 5 * u)} ${f(y - 13 * u)} L${f(x + 6 * u)} ${f(y - 1.5 * u)} Z`,
      cloth,
    )
  );
}

/** Ripples of a boat's reflection under it. */
function wake(x: number, y: number, u: number, color: string): string {
  return `<path d="M${f(x - 7 * u)} ${f(y + 3 * u)} h${f(14 * u)} M${f(x - 4 * u)} ${f(y + 5 * u)} h${f(8 * u)}" stroke="${color}" stroke-width="${f(0.8 * u)}" stroke-linecap="round" opacity="0.5"/>`;
}

export function landmark(kind: Landmark, ctx: LandmarkContext): string {
  const { unit: u, color, light } = ctx;
  const waterY = (k: number): number =>
    (ctx.waterTop ?? 0) + ((ctx.waterBottom ?? 0) - (ctx.waterTop ?? 0)) * k;
  switch (kind) {
    case 'sailboats':
      return spots(ctx, [0.18, 0.58, 0.86])
        .map((x, i) => {
          const y = waterY(0.35 + (i % 2) * 0.25);
          return sail(x, y, u * (0.8 + (i % 2) * 0.2), color, light) + wake(x, y, u, light);
        })
        .join('');
    case 'caiques':
      return spots(ctx, [0.12, 0.46, 0.74])
        .map((x, i) => {
          const y = waterY(0.4 + (i % 2) * 0.2);
          return (
            fill(
              `M${f(x - 7 * u)} ${f(y - 1.2 * u)} Q${f(x)} ${f(y + 2.4 * u)} ${f(x + 7 * u)} ${f(y - 1.6 * u)} L${f(x + 5 * u)} ${f(y)} H${f(x - 5 * u)} Z`,
              color,
            ) +
            fill(
              `M${f(x - 2 * u)} ${f(y - 1 * u)} h${f(4 * u)} v${f(-2 * u)} h${f(-4 * u)} Z`,
              light,
            ) +
            wake(x, y, u, light)
          );
        })
        .join('');
    case 'feluccas':
      return spots(ctx, [0.2, 0.52, 0.82])
        .map((x, i) => {
          const y = waterY(0.45 + (i % 2) * 0.2);
          return feluccaSail(x, y, u, color, light) + wake(x, y, u, light);
        })
        .join('');
    case 'maidenTower': {
      const [x] = spots(ctx, [0.42, 0.3]);
      if (x === undefined) return '';
      const y = waterY(0.55);
      return (
        fill(`M${f(x - 9 * u)} ${f(y)} Q${f(x)} ${f(y - 3 * u)} ${f(x + 9 * u)} ${f(y)} Z`, color) +
        fill(
          `M${f(x - 3 * u)} ${f(y - 1 * u)} V${f(y - 14 * u)} H${f(x + 3 * u)} V${f(y - 1 * u)} Z`,
          light,
        ) +
        fill(
          `M${f(x - 3.6 * u)} ${f(y - 14 * u)} L${f(x)} ${f(y - 21 * u)} L${f(x + 3.6 * u)} ${f(y - 14 * u)} Z`,
          color,
        ) +
        fill(
          `M${f(x + 3 * u)} ${f(y - 6 * u)} h${f(4 * u)} v${f(5 * u)} h${f(-4 * u)} Z`,
          light,
          'opacity="0.85"',
        ) +
        lamp(ctx, x, y - 10 * u, 1.1, 0) +
        lamp(ctx, x, y - 5 * u, 1, 1) +
        wake(x, y, u * 1.3, light)
      );
    }
    case 'shoreHouses':
      return spots(ctx, [0.06, 0.12, 0.2, 0.27, 0.36, 0.62, 0.7, 0.78, 0.9, 0.95])
        .map((x, i) => {
          const y = onRidge(ctx, x) + 2 * u;
          const w = (4 + (i % 3)) * u;
          const h = (3 + (i % 2) * 2) * u;
          return (
            fill(`M${f(x)} ${f(y)} v${f(-h)} h${f(w)} v${f(h)} Z`, light, 'opacity="0.85"') +
            lamp(ctx, x + w / 2, y - h / 2, 1, i) +
            fill(
              `M${f(x - 0.6 * u)} ${f(y - h)} l${f(w / 2 + 0.6 * u)} ${f(-1.8 * u)} l${f(w / 2 + 0.6 * u)} ${f(1.8 * u)} Z`,
              mix(P.coral, color, 0.45),
            )
          );
        })
        .join('');
    case 'bridge': {
      if (ctx.waterTop === undefined || ctx.waterBottom === undefined) return '';
      const deck = waterY(0.38);
      const a = ctx.width * 0.06;
      const b = ctx.width * 0.94;
      const towers = [a + (b - a) * 0.3, a + (b - a) * 0.7];
      const red = mix(P.coral, color, 0.35);
      const towerH = 26 * u;
      const cables = towers
        .map((tx, i) => {
          const other = towers[1 - i] ?? tx;
          const mid = (tx + other) / 2;
          const out = i === 0 ? a : b;
          return `<path d="M${f(out)} ${f(deck - 2 * u)} Q${f((out + tx) / 2)} ${f(deck - 6 * u)} ${f(tx)} ${f(deck - towerH)} Q${f(mid)} ${f(deck - 4 * u)} ${f(other)} ${f(deck - towerH)}" fill="none" stroke="${red}" stroke-width="${f(0.9 * u)}"/>`;
        })
        .join('');
      const hangers = Array.from({ length: 24 }, (_, i) => {
        const x = towers[0]! + ((towers[1]! - towers[0]!) * (i + 0.5)) / 24;
        const t = Math.abs((i + 0.5) / 24 - 0.5) * 2;
        const top = deck - 4 * u - (towerH - 4 * u) * t * t;
        return `M${f(x)} ${f(top)} V${f(deck)}`;
      }).join(' ');
      return (
        `<path d="${hangers}" stroke="${red}" stroke-width="${f(0.4 * u)}" opacity="0.7"/>` +
        cables +
        towers
          .map((tx) =>
            fill(
              `M${f(tx - 1.6 * u)} ${f(deck + 8 * u)} V${f(deck - towerH)} H${f(tx + 1.6 * u)} V${f(deck + 8 * u)} Z`,
              red,
            ),
          )
          .join('') +
        fill(`M${f(a)} ${f(deck)} H${f(b)} V${f(deck + 1.8 * u)} H${f(a)} Z`, red)
      );
    }
    case 'pagoda': {
      const [x] = spots(ctx, [0.3, 0.7]);
      if (x === undefined) return '';
      const y = onRidge(ctx, x) + 3 * u;
      const tiers = [0, 1, 2, 3, 4]
        .map((i) => {
          const w = (11 - i * 1.6) * u;
          const ty = y - (4 + i * 6) * u;
          return (
            fill(
              `M${f(x - w * 0.45)} ${f(ty + 4 * u)} V${f(ty)} H${f(x + w * 0.45)} V${f(ty + 4 * u)} Z`,
              color,
            ) +
            fill(
              `M${f(x - w)} ${f(ty)} Q${f(x)} ${f(ty - 2.2 * u)} ${f(x + w)} ${f(ty)} L${f(x + w * 0.7)} ${f(ty - 1.6 * u)} H${f(x - w * 0.7)} Z`,
              color,
            )
          );
        })
        .join('');
      return (
        tiers +
        fill(
          `M${f(x - 0.4 * u)} ${f(y - 30 * u)} V${f(y - 40 * u)} H${f(x + 0.4 * u)} V${f(y - 30 * u)} Z`,
          color,
        )
      );
    }
    case 'caravan': {
      const start = ctx.width * 0.58;
      return Array.from({ length: 5 }, (_, i) => {
        const x = start + i * 11 * u;
        const y = onRidge(ctx, x) + 0.5 * u;
        return fill(
          `M${f(x)} ${f(y)} v${f(-4 * u)} q${f(1 * u)} ${f(-3 * u)} ${f(3 * u)} ${f(-2.4 * u)} q${f(1.4 * u)} ${f(-2.4 * u)} ${f(3 * u)} 0 q${f(1.4 * u)} 0 ${f(2 * u)} ${f(-2 * u)} l${f(1.6 * u)} ${f(-1.6 * u)} l${f(0.6 * u)} ${f(1 * u)} l${f(-1.4 * u)} ${f(2 * u)} q${f(-0.6 * u)} ${f(2 * u)} ${f(-2 * u)} ${f(2.6 * u)} v${f(4 * u)} h${f(-0.8 * u)} v${f(-3.4 * u)} h${f(-5.4 * u)} v${f(3.4 * u)} Z`,
          color,
        );
      }).join('');
    }
    case 'windmills':
      return spots(ctx, [0.08, 0.22, 0.4, 0.63, 0.8, 0.93])
        .map((x, i) => {
          const s = u * (i % 2 === 0 ? 1 : 0.75);
          const y = onRidge(ctx, x) + 1 * s;
          const hub = y - 15 * s;
          const a = (i * 23 * Math.PI) / 180;
          const blades = [0, 1, 2, 3]
            .map((k) => {
              const t = a + (k * Math.PI) / 2;
              const ex = x + Math.cos(t) * 11 * s;
              const ey = hub + Math.sin(t) * 11 * s;
              const nx = Math.cos(t + Math.PI / 2) * 1.4 * s;
              const ny = Math.sin(t + Math.PI / 2) * 1.4 * s;
              return `M${f(x)} ${f(hub)} L${f(ex)} ${f(ey)} L${f(ex + nx)} ${f(ey + ny)} L${f(x + nx * 0.4)} ${f(hub + ny * 0.4)} Z`;
            })
            .join(' ');
          return (
            fill(
              `M${f(x - 3.4 * s)} ${f(y)} L${f(x - 2 * s)} ${f(hub + 1 * s)} H${f(x + 2 * s)} L${f(x + 3.4 * s)} ${f(y)} Z`,
              color,
            ) +
            fill(
              `M${f(x - 2.6 * s)} ${f(hub + 1.4 * s)} Q${f(x)} ${f(hub - 3 * s)} ${f(x + 2.6 * s)} ${f(hub + 1.4 * s)} Z`,
              color,
            ) +
            fill(blades, color, 'opacity="0.9"')
          );
        })
        .join('');
    case 'fortWall': {
      if (!ctx.ridge) return '';
      const from = ctx.width * 0.04;
      const to = ctx.width * 0.96;
      const step = 3 * u;
      const pts: string[] = [];
      for (let x = from; x <= to; x += step)
        pts.push(`${f(x)} ${f(heightAt(ctx.ridge, x) + 1 * u)}`);
      const wall = `<path d="M${pts.join(' L')}" fill="none" stroke="${light}" stroke-width="${f(2.4 * u)}" stroke-linejoin="round" opacity="0.9"/>`;
      const bastions = Array.from({ length: 9 }, (_, i) => {
        const x = from + ((to - from) * (i + 0.5)) / 9;
        const y = heightAt(ctx.ridge!, x);
        return (
          fill(
            `M${f(x - 2.4 * u)} ${f(y + 2 * u)} V${f(y - 4 * u)} H${f(x + 2.4 * u)} V${f(y + 2 * u)} Z`,
            light,
            'opacity="0.95"',
          ) + lamp(ctx, x, y - 1.5 * u, 0.9, i)
        );
      }).join('');
      return wall + bastions;
    }
    case 'waterPalace': {
      const [x] = spots(ctx, [0.36, 0.64]);
      if (x === undefined) return '';
      const y = waterY(0.6);
      return (
        fill(`M${f(x - 12 * u)} ${f(y)} V${f(y - 7 * u)} H${f(x + 12 * u)} V${f(y)} Z`, light) +
        [-10, 10]
          .map((dx) =>
            fill(
              `M${f(x + dx * u - 2 * u)} ${f(y - 7 * u)} Q${f(x + dx * u)} ${f(y - 11 * u)} ${f(x + dx * u + 2 * u)} ${f(y - 7 * u)} Z`,
              light,
            ),
          )
          .join('') +
        [-6, -2, 2, 6]
          .map((dx) =>
            fill(
              `M${f(x + dx * u - 0.8 * u)} ${f(y - 1 * u)} v${f(-3 * u)} h${f(1.6 * u)} v${f(3 * u)} Z`,
              color,
              'opacity="0.6"',
            ),
          )
          .join('') +
        `<path d="M${f(x - 12 * u)} ${f(y + 1.6 * u)} h${f(24 * u)} M${f(x - 8 * u)} ${f(y + 3.4 * u)} h${f(16 * u)}" stroke="${light}" stroke-width="${f(0.8 * u)}" opacity="0.45"/>`
      );
    }
    case 'farPyramids':
      return spots(ctx, [0.16, 0.24, 0.3, 0.84])
        .map((x, i) => {
          const s = u * [1, 0.7, 0.45, 0.8][i]!;
          const y = (ctx.waterTop ?? onRidge(ctx, x)) + 0.5 * u;
          return (
            fill(
              `M${f(x - 16 * s)} ${f(y)} L${f(x)} ${f(y - 14 * s)} L${f(x + 16 * s)} ${f(y)} Z`,
              light,
            ) +
            fill(
              `M${f(x - 16 * s)} ${f(y)} L${f(x)} ${f(y - 14 * s)} L${f(x - 2 * s)} ${f(y)} Z`,
              color,
            )
          );
        })
        .join('');
    case 'pigeonTowers':
      return spots(ctx, [0.1, 0.18, 0.66, 0.9])
        .map((x) => {
          const y = onRidge(ctx, x) + 2 * u;
          return (
            fill(
              `M${f(x - 4 * u)} ${f(y)} V${f(y - 9 * u)} Q${f(x)} ${f(y - 14 * u)} ${f(x + 4 * u)} ${f(y - 9 * u)} V${f(y)} Z`,
              light,
            ) +
            fill(
              `M${f(x - 4 * u)} ${f(y)} V${f(y - 9 * u)} Q${f(x - 2 * u)} ${f(y - 12 * u)} ${f(x)} ${f(y - 12.6 * u)} V${f(y)} Z`,
              color,
              'opacity="0.5"',
            )
          );
        })
        .join('');
    case 'kasbah':
      return spots(ctx, [0.12, 0.86])
        .map((x) => {
          const y = onRidge(ctx, x) + 3 * u;
          return (
            fill(`M${f(x - 10 * u)} ${f(y)} V${f(y - 8 * u)} H${f(x + 10 * u)} V${f(y)} Z`, light) +
            [-10, 6]
              .map((dx) =>
                fill(
                  `M${f(x + dx * u)} ${f(y - 6 * u)} V${f(y - 13 * u)} h${f(4 * u)} V${f(y - 6 * u)} Z`,
                  light,
                ),
              )
              .join('') +
            fill(
              `M${f(x - 10 * u)} ${f(y)} V${f(y - 8 * u)} h${f(4 * u)} V${f(y)} Z`,
              color,
              'opacity="0.45"',
            ) +
            lamp(ctx, x - 2 * u, y - 4.5 * u, 1.1, 0) +
            lamp(ctx, x + 3 * u, y - 4.5 * u, 1.1, 1) +
            lamp(ctx, x + 8 * u, y - 10 * u, 1, 2)
          );
        })
        .join('');
    case 'caravanserai': {
      const [x] = spots(ctx, [0.2, 0.8]);
      if (x === undefined) return '';
      const y = onRidge(ctx, x) + 3 * u;
      return (
        fill(`M${f(x - 18 * u)} ${f(y)} V${f(y - 7 * u)} H${f(x + 18 * u)} V${f(y)} Z`, light) +
        fill(
          `M${f(x - 5 * u)} ${f(y - 7 * u)} V${f(y - 11 * u)} H${f(x + 5 * u)} V${f(y - 7 * u)} Z`,
          light,
        ) +
        fill(
          `M${f(x - 2.4 * u)} ${f(y)} V${f(y - 5 * u)} Q${f(x)} ${f(y - 8 * u)} ${f(x + 2.4 * u)} ${f(y - 5 * u)} V${f(y)} Z`,
          color,
          'opacity="0.6"',
        ) +
        // Lamps in the rooms round the court, and a fire in the gate.
        [-14, -9, 9, 14].map((dx, i) => lamp(ctx, x + dx * u, y - 3.6 * u, 1, i)).join('') +
        lamp(ctx, x, y - 2.6 * u, 1.6, 1)
      );
    }
    case 'aqueduct': {
      const a = ctx.width * 0.06;
      const b = ctx.width * 0.4;
      const y = onRidge(ctx, (a + b) / 2) + 4 * u;
      const arches = Math.max(4, Math.round((b - a) / (7 * u)));
      const span = (b - a) / arches;
      const holes = Array.from({ length: arches }, (_, i) => {
        const x = a + i * span + span * 0.18;
        const w = span * 0.64;
        return `M${f(x)} ${f(y)} V${f(y - 5 * u)} A${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(x + w)} ${f(y - 5 * u)} V${f(y)} Z`;
      }).join(' ');
      return `<path d="M${f(a)} ${f(y)} V${f(y - 10 * u)} H${f(b)} V${f(y)} Z ${holes}" fill="${light}" fill-rule="evenodd" opacity="0.9"/>`;
    }
    case 'temple': {
      const [x] = spots(ctx, [0.16, 0.84]);
      if (x === undefined) return '';
      const y = onRidge(ctx, x) + 2 * u;
      const cols = [0, 1, 2, 3, 4, 5]
        .map((i) =>
          fill(
            `M${f(x - 10 * u + i * 4 * u)} ${f(y)} v${f(-9 * u)} h${f(1.6 * u)} v${f(9 * u)} Z`,
            light,
          ),
        )
        .join('');
      return (
        cols +
        fill(
          `M${f(x - 11 * u)} ${f(y - 9 * u)} h${f(23 * u)} v${f(-1.6 * u)} h${f(-23 * u)} Z`,
          light,
        ) +
        fill(
          `M${f(x - 11 * u)} ${f(y - 10.6 * u)} L${f(x + 0.5 * u)} ${f(y - 14 * u)} L${f(x + 12 * u)} ${f(y - 10.6 * u)} Z`,
          light,
          'opacity="0.8"',
        )
      );
    }
    case 'hillChapel': {
      const [x] = spots(ctx, [0.86, 0.14]);
      if (x === undefined) return '';
      const y = onRidge(ctx, x) + 2 * u;
      return (
        fill(
          `M${f(x - 6 * u)} ${f(y)} V${f(y - 6 * u)} L${f(x)} ${f(y - 9 * u)} L${f(x + 6 * u)} ${f(y - 6 * u)} V${f(y)} Z`,
          light,
        ) +
        fill(
          `M${f(x + 2 * u)} ${f(y - 7 * u)} V${f(y - 14 * u)} h${f(3 * u)} V${f(y - 7 * u)} Z`,
          light,
        ) +
        fill(
          `M${f(x + 3.2 * u)} ${f(y - 14 * u)} v${f(-2.6 * u)} h${f(0.6 * u)} v${f(2.6 * u)} Z`,
          color,
        ) +
        lamp(ctx, x - 2 * u, y - 3 * u, 1.1, 0) +
        lamp(ctx, x + 3.5 * u, y - 10.5 * u, 1, 1)
      );
    }
  }
}
