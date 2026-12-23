import type { CityId } from '../../core/meta';
import { PALETTE as P } from '../theme';
import { path, rect } from './cityParts';

/*
 * Clouds the way each culture paints them. All shapes are filled, never thin strokes, so
 * they read as clouds at any size instead of loose lines.
 */

export type CloudStyle = 'iznik' | 'kasumi' | 'puff';

export const CLOUD_STYLE: Readonly<Record<CityId, CloudStyle>> = {
  troy: 'iznik',
  ephesus: 'iznik',
  byzantium: 'iznik',
  konya: 'iznik',
  ottoman: 'iznik',
  fez: 'puff',
  lisbon: 'puff',
  puebla: 'puff',
  kyoto: 'kasumi',
  samarkand: 'iznik',
  delft: 'puff',
  jaipur: 'puff',
  cairo: 'puff',
  isfahan: 'iznik',
  cusco: 'puff',
  ravenna: 'iznik',
  granada: 'puff',
  yogyakarta: 'puff',
};

/** Size of one cloud drawing at scale 1, for callers that lay clouds out. */
export const CLOUD_BOX = { w: 60, h: 22 } as const;

/**
 * Iznik cloud: a lobed body with a curl tucked into each end, as on tiles and kaftans.
 * Drawn in a 60 x 22 box from (x, y) at its top left.
 */
function iznik(x: number, y: number, s: number): string {
  const at = (dx: number, dy: number): string => `${x + dx * s} ${y + dy * s}`;
  const r = (n: number): number => n * s;
  const body =
    `M${at(8, 20)} ` +
    `A${r(6)} ${r(6)} 0 0 1 ${at(9, 9)} ` +
    `A${r(9)} ${r(9)} 0 0 1 ${at(25, 4)} ` +
    `A${r(10)} ${r(10)} 0 0 1 ${at(42, 5)} ` +
    `A${r(8)} ${r(8)} 0 0 1 ${at(53, 12)} ` +
    `A${r(5)} ${r(5)} 0 0 1 ${at(52, 20)} Z`;
  const curl = (cx: number, mirror: number): string =>
    path(
      `M${at(cx, 19)} a${r(3.4)} ${r(3.4)} 0 1 ${mirror} ${r(mirror ? 5 : -5)} ${r(-3)}`,
      'none',
      `stroke="${P.sandDark}" stroke-width="${r(1.3)}" stroke-linecap="round" opacity="0.45"`,
    );
  return (
    path(body, P.white, `stroke="${P.creamDeep}" stroke-width="${r(1.6)}"`) +
    curl(14, 1) +
    curl(46, 0)
  );
}

/** Kasumi: the long gold mist bars of folding screens. */
function kasumi(x: number, y: number, s: number): string {
  const bar = (dx: number, dy: number, w: number): string =>
    rect(x + dx * s, y + dy * s, w * s, 5 * s, P.saffron, `rx="${2.5 * s}" opacity="0.34"`);
  return bar(4, 2, 40) + bar(14, 9, 44) + bar(0, 16, 26);
}

function puff(x: number, y: number, s: number): string {
  const at = (dx: number, dy: number): string => `${x + dx * s} ${y + dy * s}`;
  const r = (n: number): number => n * s;
  return path(
    `M${at(6, 21)} A${r(6)} ${r(6)} 0 0 1 ${at(10, 10)} A${r(10)} ${r(10)} 0 0 1 ${at(29, 6)} ` +
      `A${r(8)} ${r(8)} 0 0 1 ${at(44, 9)} A${r(7)} ${r(7)} 0 0 1 ${at(54, 21)} Z`,
    P.white,
    'opacity="0.88"',
  );
}

const DRAW: Readonly<Record<CloudStyle, (x: number, y: number, s: number) => string>> = {
  iznik,
  kasumi,
  puff,
};

export function cloud(style: CloudStyle, x: number, y: number, s: number): string {
  return DRAW[style](x, y, s);
}

/** One cloud as a standalone SVG, for HTML layers that move clouds about. */
export function cloudSvg(city: CityId, scale = 1): string {
  const w = CLOUD_BOX.w * scale;
  const h = CLOUD_BOX.h * scale;
  return (
    `<svg viewBox="0 0 ${CLOUD_BOX.w} ${CLOUD_BOX.h}" width="${w}" height="${h}" aria-hidden="true">` +
    cloud(CLOUD_STYLE[city], 1, 0, 0.96) +
    `</svg>`
  );
}
