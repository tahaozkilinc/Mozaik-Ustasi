import type { CityId } from '../../../core/meta';
import { createRng, type Rng } from '../../../core/rng';
import { mix, PALETTE as P } from '../../theme';
import { CLOUD_STYLE } from '../clouds';
import { groveTree, plantNear, plantRow, type Plant } from './flora';
import { landmark, type LandmarkContext } from './landmarks';
import { LANDSCAPES, type Landmark, type Landscape, type RangeLayer } from './landscapes';
import { litColor, skyAt, skyFor, type Sky, type SkyPhase } from './sky';
import {
  heightAt,
  raiseCone,
  ridge,
  ridgeLine,
  ridgeShape,
  shadowFlanks,
  snowCap,
  type Ridge,
} from './terrain';

/*
 * The world painter: a whole landscape as one SVG at the exact pixel size it is shown at,
 * so ridges never stretch and the land reaches every edge on any screen. Painted back to
 * front: sky, stars, sun or moon, cloud banks, ranges fading into the air, water with the
 * sun's path on it, the near land, plants, birds, then light and a vignette over it all.
 */

export type WorldMode = 'hero' | 'game' | 'backdrop';

export interface WorldOptions {
  readonly width: number;
  readonly height: number;
  readonly phase: SkyPhase;
  /** Paint the sky of this moment (sun position, blended light) instead of the phase's. */
  readonly at?: Date;
  readonly mode: WorldMode;
  /** Where the near land begins (the city's ground line on the home screen). */
  readonly horizon: number;
  /** Pixels per scene unit: one unit is one pixel of a 320-wide city drawing. */
  readonly unit: number;
  /** Bands across the width to keep landmarks out of, e.g. under the app's column. */
  readonly avoid?: readonly (readonly [number, number])[];
  /** Scales range heights, so mountains fill a tall sky as well as a short one. */
  readonly lift?: number;
}

const f = (n: number): string => n.toFixed(1);
let serial = 0;

/** Which landmarks stand on which layer: the far shore, the water, or a range's crest. */
const ON_WATER: ReadonlySet<Landmark> = new Set([
  'sailboats',
  'caiques',
  'feluccas',
  'maidenTower',
  'bridge',
  'waterPalace',
]);
const ON_FAR: ReadonlySet<Landmark> = new Set([
  'shoreHouses',
  'fortWall',
  'farPyramids',
  'windmills',
]);

/** How far into the night this light is, 0 by day and 1 at full dark. */
function nightOf(sky: Sky): number {
  return Math.min(1, sky.dark / 0.58);
}

/** A value that eases from its day amount to its night amount as the light fades. */
function byNightValue(sky: Sky, day: number, night: number): number {
  const n = nightOf(sky);
  return day + (night - day) * n;
}

function byNight(sky: Sky, day: number, night: number): string {
  return (day + (night - day) * nightOf(sky)).toFixed(2);
}

function aerial(depth: number): number {
  return 0.06 + 0.46 * (1 - depth) ** 1.3;
}

interface Painted {
  readonly ridge: Ridge;
  readonly color: string;
  readonly base: number;
}

export function worldSvg(city: CityId, o: WorldOptions): string {
  const id = `w${++serial}`;
  const land = LANDSCAPES[city];
  const sky = o.at ? skyAt(city, o.at) : skyFor(city, o.phase);
  const { width: w, height: h, unit: u, horizon } = o;
  // The same scene for the same size, whatever the hour: only the light and the sun move.
  const seed = city.length * 977 + Math.round(w) * 3 + Math.round(h);
  const rng = createRng(seed);
  const defs: string[] = [];
  const out: string[] = [];

  // ---- sky ----------------------------------------------------------------------
  const skyBottom = horizon - (land.water ? land.water.depth * u : 0);
  defs.push(
    `<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="${f(skyBottom)}" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0" stop-color="${sky.top}"/>` +
      `<stop offset="0.58" stop-color="${sky.mid}"/>` +
      `<stop offset="1" stop-color="${sky.low}"/>` +
      `</linearGradient>`,
  );
  out.push(`<rect width="${f(w)}" height="${f(h)}" fill="url(#${id}-sky)"/>`);

  const sunX = w * sky.sunAt.x;
  // In the hero the top of the sky holds the city's name, so a high sun or moon rides lower.
  const highSky = o.mode === 'hero' ? Math.max(sky.sunAt.y, 0.44) : sky.sunAt.y;
  const sunY = Math.max(40 * u, skyBottom * highSky);
  const sunR = 15 * u * sky.sunSize;

  if (sky.starlight > 0.04) out.push(stars(w, skyBottom, createRng(seed + 17), sky.starlight, u));
  out.push(sunOrMoon(id, defs, sky, sunX, sunY, sunR, w, skyBottom));

  // ---- cloud banks behind the ranges --------------------------------------------------
  const lift = o.lift ?? 1;
  const farHeight = Math.max(
    ...land.ranges.map((layer) =>
      Math.max(layer.ridge.height, ...(layer.cones ?? []).map((c) => c.height)),
    ),
  );
  const farTop = skyBottom - farHeight * lift * u;
  out.push(cloudBanks(city, id, defs, sky, w, skyBottom, farTop, u, rng));

  // ---- ranges --------------------------------------------------------------------
  const painted: Painted[] = [];
  const waterTop = land.water ? horizon - land.water.depth * u : undefined;
  const ranges = land.ranges;
  let waterDrawn = false;
  ranges.forEach((layer, index) => {
    if (land.water && !layer.beyondWater && !waterDrawn) {
      out.push(water(id, defs, land, sky, w, waterTop!, horizon, sunX, u, painted, rng));
      waterDrawn = true;
      out.push(
        landmarksOn(
          land,
          (k) => ON_WATER.has(k),
          sky,
          w,
          u,
          o,
          painted.at(-1)?.ridge,
          waterTop,
          horizon,
          rng,
        ),
      );
    }
    const base = layer.beyondWater && waterTop !== undefined ? waterTop + 1.5 * u : horizon + 2 * u;
    const p = range(id, defs, layer, index, sky, w, base, u, h, lift);
    painted.push(p.painted);
    out.push(p.svg);
    if (index === 0 || layer.beyondWater) {
      out.push(
        landmarksOn(
          land,
          (k) => ON_FAR.has(k),
          sky,
          w,
          u,
          o,
          p.painted.ridge,
          waterTop,
          horizon,
          rng,
          layer.depth,
        ),
      );
    }
    if (land.mist && index < ranges.length - 1) {
      out.push(mistBand(id, defs, sky, w, base, u, index, Math.min(...p.painted.ridge.ys)));
    }
  });
  if (land.water && !waterDrawn) {
    out.push(water(id, defs, land, sky, w, waterTop!, horizon, sunX, u, painted, rng));
    out.push(
      landmarksOn(land, (k) => ON_WATER.has(k), sky, w, u, o, undefined, waterTop, horizon, rng),
    );
  }
  // Landmarks that stand on the nearer ranges.
  const near = painted.at(-1);
  if (near) {
    out.push(
      landmarksOn(
        land,
        (k) => !ON_WATER.has(k) && !ON_FAR.has(k),
        sky,
        w,
        u,
        o,
        near.ridge,
        waterTop,
        horizon,
        rng,
        ranges.at(-1)?.depth ?? 0.6,
      ),
    );
  }

  // Haze where the land meets the sky.
  defs.push(
    `<linearGradient id="${id}-haze" x1="0" y1="${f(horizon - 46 * u)}" x2="0" y2="${f(horizon + 4 * u)}" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0" stop-color="${sky.haze}" stop-opacity="0"/>` +
      `<stop offset="1" stop-color="${sky.haze}" stop-opacity="${byNight(sky, 0.42, 0.25)}"/>` +
      `</linearGradient>`,
  );
  out.push(
    `<rect y="${f(horizon - 46 * u)}" width="${f(w)}" height="${f(50 * u)}" fill="url(#${id}-haze)"/>`,
  );
  // At night the town's lamps warm the air above it.
  const lampLight = nightOf(sky);
  if (lampLight > 0.3 && o.mode !== 'game') {
    const lamp = mix(P.saffron, P.coral, 0.25);
    defs.push(
      `<radialGradient id="${id}-lamps" cx="0.5" cy="1" r="0.5" gradientUnits="objectBoundingBox">` +
        `<stop offset="0" stop-color="${lamp}" stop-opacity="0.34"/>` +
        `<stop offset="0.55" stop-color="${lamp}" stop-opacity="0.1"/>` +
        `<stop offset="1" stop-color="${lamp}" stop-opacity="0"/>` +
        `</radialGradient>`,
    );
    const gw = o.mode === 'hero' ? w * 1.2 : w * 0.7;
    out.push(
      `<rect x="${f(w / 2 - gw / 2)}" y="${f(horizon - 120 * u)}" width="${f(gw)}" height="${f(130 * u)}" fill="url(#${id}-lamps)" opacity="${lampLight.toFixed(2)}"/>`,
    );
  }

  // ---- near land -------------------------------------------------------------------
  out.push(nearLand(id, defs, land, sky, o, rng));

  // ---- birds -------------------------------------------------------------------
  out.push(birds(land.birds, sky, w, skyBottom, u, rng, sunX));

  // ---- light over everything ---------------------------------------------------------
  defs.push(
    `<radialGradient id="${id}-light" cx="${f(sunX)}" cy="${f(sunY)}" r="${f(Math.max(w, h) * 0.9)}" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0" stop-color="${sky.halo}" stop-opacity="${sky.moon ? 0.12 : 0.32}"/>` +
      `<stop offset="0.5" stop-color="${sky.halo}" stop-opacity="0"/>` +
      `</radialGradient>`,
    `<radialGradient id="${id}-vignette" cx="50%" cy="46%" r="75%">` +
      `<stop offset="0.6" stop-color="${P.navyDeep}" stop-opacity="0"/>` +
      `<stop offset="1" stop-color="${P.navyDeep}" stop-opacity="${(0.16 + sky.dark * 0.42).toFixed(2)}"/>` +
      `</radialGradient>`,
  );
  out.push(
    `<rect width="${f(w)}" height="${f(h)}" fill="url(#${id}-light)" style="mix-blend-mode:screen"/>`,
  );
  if (o.mode !== 'hero')
    out.push(`<rect width="${f(w)}" height="${f(h)}" fill="url(#${id}-vignette)"/>`);

  return (
    `<svg class="world" data-phase="${sky.phase}" viewBox="0 0 ${f(w)} ${f(h)}" width="${f(w)}" height="${f(h)}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">` +
    `<defs>${defs.join('')}</defs>` +
    out.join('') +
    `</svg>`
  );
}

// ---- sky pieces ------------------------------------------------------------------------

function stars(w: number, bottom: number, rng: Rng, light: number, u: number): string {
  // Always the same stars in the same places; the light of the hour decides how many show.
  const count = Math.round((w * bottom) / 2600);
  const items: string[] = [];
  for (let i = 0; i < count; i++) {
    const x = rng.next() * w;
    // More stars high up, fewer near the glow of the horizon.
    const y = rng.next() ** 1.6 * bottom * 0.85;
    const big = rng.next() < 0.08;
    const r = (big ? 1.3 : 0.45 + rng.next() * 0.5) * Math.min(1.4, Math.max(0.8, u));
    const op = (0.35 + rng.next() * 0.6) * light;
    const twinkle = big || rng.next() < 0.18;
    // Faint stars come out last.
    if (op < 0.12) continue;
    items.push(
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${P.creamLight}" opacity="${op.toFixed(2)}"` +
        (twinkle
          ? ` class="twinkle" style="animation-delay:${(-rng.next() * 6).toFixed(2)}s"`
          : '') +
        `/>`,
    );
    if (big && light > 0.8) {
      items.push(
        `<path d="M${f(x - r * 4)} ${f(y)} H${f(x + r * 4)} M${f(x)} ${f(y - r * 4)} V${f(y + r * 4)}" stroke="${P.creamLight}" stroke-width="${f(r * 0.4)}" opacity="${(op * 0.5).toFixed(2)}"/>`,
      );
    }
  }
  return `<g class="world-stars">${items.join('')}</g>`;
}

function sunOrMoon(
  id: string,
  defs: string[],
  sky: Sky,
  x: number,
  y: number,
  r: number,
  w: number,
  bottom: number,
): string {
  defs.push(
    `<radialGradient id="${id}-halo" cx="${f(x)}" cy="${f(y)}" r="${f(r * 7)}" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0" stop-color="${sky.halo}" stop-opacity="0.75"/>` +
      `<stop offset="0.18" stop-color="${sky.halo}" stop-opacity="0.38"/>` +
      `<stop offset="0.5" stop-color="${sky.halo}" stop-opacity="0.1"/>` +
      `<stop offset="1" stop-color="${sky.halo}" stop-opacity="0"/>` +
      `</radialGradient>`,
  );
  let disc: string;
  if (sky.moon) {
    // The lit disc with a shadow disc cut out of it: waxing lit from the right, waning
    // from the left, as seen from the north. Without a date, a pleasant crescent.
    const age = sky.moonAge;
    const shadow =
      age === undefined
        ? { dx: -r * 0.42, dy: -r * 0.22, r: r * 0.9 }
        : {
            dx: age < 0.5 ? -r * 2.05 * (age / 0.5) : r * 2.05 * ((1 - age) / 0.5),
            dy: 0,
            r: r * 1.02,
          };
    defs.push(
      `<mask id="${id}-moon"><rect x="${f(x - r * 2)}" y="${f(y - r * 2)}" width="${f(r * 4)}" height="${f(r * 4)}" fill="#fff"/>` +
        `<circle cx="${f(x + shadow.dx)}" cy="${f(y + shadow.dy)}" r="${f(shadow.r)}" fill="#000"/></mask>`,
    );
    disc =
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${sky.sun}" mask="url(#${id}-moon)"/>` +
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${sky.sun}" opacity="0.08"/>`;
  } else {
    defs.push(
      `<radialGradient id="${id}-disc" cx="45%" cy="40%" r="60%">` +
        `<stop offset="0" stop-color="${mix(sky.sun, P.white, 0.55)}"/>` +
        `<stop offset="1" stop-color="${sky.sun}"/>` +
        `</radialGradient>`,
    );
    disc = `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${id}-disc)"/>`;
  }
  // Long soft rays when the sun is low.
  let rays = '';
  if (sky.rays > 0.05) {
    const len = Math.max(w, bottom) * 1.2;
    rays = Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI + (i / 8) * Math.PI * 1.0 - 0.1;
      const spread = 0.035;
      const x1 = x + Math.cos(a - spread) * len;
      const y1 = y + Math.sin(a - spread) * len;
      const x2 = x + Math.cos(a + spread) * len;
      const y2 = y + Math.sin(a + spread) * len;
      return `M${f(x)} ${f(y)} L${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)} Z`;
    }).join(' ');
    rays = `<path d="${rays}" fill="${sky.halo}" opacity="${(0.1 * sky.rays).toFixed(3)}" style="mix-blend-mode:screen"/>`;
  }
  return (
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 7)}" fill="url(#${id}-halo)"/>` + rays + disc
  );
}

function cloudBanks(
  city: CityId,
  id: string,
  defs: string[],
  sky: Sky,
  w: number,
  bottom: number,
  farTop: number,
  u: number,
  rng: Rng,
): string {
  const style = CLOUD_STYLE[city];
  const parts: string[] = [];
  defs.push(
    `<linearGradient id="${id}-cloud" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${sky.clouds}"/>` +
      `<stop offset="1" stop-color="${mix(sky.clouds, sky.cloudShade, 0.55)}"/>` +
      `</linearGradient>`,
  );
  if (style === 'kasumi') return '';
  // High wisps, each a few soft layers so it reads as vapour rather than a line.
  for (let i = 0; i < 3; i++) {
    const y = farTop * (0.25 + rng.next() * 0.45);
    const x = rng.next() * w;
    const len = (70 + rng.next() * 90) * u;
    const op = Number(byNight(sky, 0.14, 0.05));
    parts.push(
      [1, 0.7, 0.4]
        .map(
          (k) =>
            `<ellipse cx="${f(x + (1 - k) * 8 * u)}" cy="${f(y)}" rx="${f((len / 2) * k)}" ry="${f(4 * u * k)}" fill="${sky.clouds}" opacity="${op}"/>`,
        )
        .join(''),
    );
  }
  // A bank of heaped cloud resting behind the mountains, lit on top. Delft and Lisbon get
  // the towering skies of the Atlantic coast.
  const tall = city === 'delft' || city === 'lisbon' ? 1.3 : 1;
  const baseY = Math.min(bottom - 10 * u, farTop + (bottom - farTop) * 0.45);
  let x = -20 * u;
  let n = 0;
  while (x < w + 20 * u) {
    const width = (40 + rng.next() * 70) * u;
    const height = (12 + rng.next() * 22) * u * tall;
    if (rng.next() < 0.5) {
      const puffs = Array.from({ length: 5 }, (_, k) => {
        const px = x + (width * (k + 0.5)) / 5;
        const pr = height * (0.45 + Math.sin((k / 4) * Math.PI) * 0.55) * (0.8 + rng.next() * 0.3);
        return `<circle cx="${f(px)}" cy="${f(baseY - pr * 0.6)}" r="${f(pr)}"/>`;
      }).join('');
      // One gradient for the whole cloud, top to base, so its puffs merge into one body.
      const cid = `${id}-cb${n++}`;
      defs.push(
        `<linearGradient id="${cid}" x1="0" y1="${f(baseY - height * 1.6)}" x2="0" y2="${f(baseY + height * 0.2)}" gradientUnits="userSpaceOnUse">` +
          `<stop offset="0" stop-color="${mix(sky.clouds, P.white, 0.25)}"/>` +
          `<stop offset="0.55" stop-color="${sky.clouds}"/>` +
          `<stop offset="1" stop-color="${mix(sky.clouds, sky.cloudShade, 0.6)}"/>` +
          `</linearGradient>`,
      );
      parts.push(
        `<g fill="url(#${cid})" opacity="${byNight(sky, 0.7, 0.3)}">${puffs}` +
          `<rect x="${f(x)}" y="${f(baseY - height * 0.4)}" width="${f(width)}" height="${f(height * 0.6)}" rx="${f(height * 0.3)}"/></g>`,
      );
    }
    x += width * (0.7 + rng.next() * 0.6);
  }
  return parts.join('');
}

// ---- ranges ----------------------------------------------------------------------------

function range(
  id: string,
  defs: string[],
  layer: RangeLayer,
  index: number,
  sky: Sky,
  w: number,
  base: number,
  u: number,
  h: number,
  lift: number,
): { svg: string; painted: Painted } {
  const spec = { ...layer.ridge, height: layer.ridge.height * lift };
  let r = ridge(spec, w, base, u, Math.max(3, 4 * Math.min(1.5, u)));
  for (const cone of layer.cones ?? []) {
    r = raiseCone(
      r,
      cone.at * w,
      base,
      base - cone.height * lift * u,
      (cone.width * w) / 2 + 40 * u * lift,
    );
  }
  const air = aerial(layer.depth);
  const color = litColor(mix(layer.color, sky.haze, air), sky);
  const foot = mix(color, sky.haze, 0.35);
  const gid = `${id}-r${index}`;
  const top = Math.min(...r.ys);
  defs.push(
    `<linearGradient id="${gid}" x1="0" y1="${f(top)}" x2="0" y2="${f(base)}" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0" stop-color="${mix(color, sky.rim, 0.1)}"/>` +
      `<stop offset="0.6" stop-color="${color}"/>` +
      `<stop offset="1" stop-color="${foot}"/>` +
      `</linearGradient>`,
  );
  const shape = ridgeShape(r, h + 2);
  const parts: string[] = [`<path d="${shape}" fill="url(#${gid})"/>`];
  const clip = `${gid}-clip`;
  defs.push(`<clipPath id="${clip}"><path d="${shape}"/></clipPath>`);

  // Texture inside the range.
  const tex: string[] = [];
  if (layer.texture === 'strata') {
    for (let y = top + 6 * u; y < base; y += 5 * u) {
      tex.push(
        `M0 ${f(y)} Q${f(w * 0.3)} ${f(y - 4 * u)} ${f(w * 0.6)} ${f(y + 2 * u)} T${f(w)} ${f(y - 2 * u)}`,
      );
    }
    parts.push(
      `<path d="${tex.join(' ')}" clip-path="url(#${clip})" fill="none" stroke="${mix(color, sky.rim, 0.35)}" stroke-width="${f(1.2 * u)}" opacity="0.4"/>`,
    );
  } else if (layer.texture === 'terraces') {
    for (let y = top + 10 * u; y < base; y += 3.4 * u) {
      tex.push(`M0 ${f(y)} Q${f(w * 0.25)} ${f(y + 3 * u)} ${f(w * 0.5)} ${f(y)} T${f(w)} ${f(y)}`);
    }
    parts.push(
      `<path d="${tex.join(' ')}" clip-path="url(#${clip})" fill="none" stroke="${mix(color, sky.rim, 0.3)}" stroke-width="${f(0.8 * u)}" opacity="0.45"/>`,
    );
  } else if (layer.texture === 'fields') {
    const rng = createRng(index * 17 + 3);
    for (let i = 0; i < 26; i++) {
      const x = rng.next() * w;
      const y = top + (base - top) * (0.35 + rng.next() * 0.6);
      const pw = (16 + rng.next() * 30) * u;
      const ph = (2 + rng.next() * 3) * u;
      const tint = rng.next() < 0.5 ? mix(color, P.saffron, 0.25) : mix(color, P.green, 0.2);
      tex.push(
        `<rect x="${f(x)}" y="${f(y)}" width="${f(pw)}" height="${f(ph)}" fill="${tint}" opacity="0.55"/>`,
      );
    }
    parts.push(`<g clip-path="url(#${clip})">${tex.join('')}</g>`);
  } else if (layer.texture === 'groves') {
    const rng = createRng(index * 29 + 5);
    const dots: string[] = [];
    for (let y = top + 8 * u; y < base + 4 * u; y += 4.5 * u) {
      for (let x = rng.next() * 8 * u; x < w; x += (6 + rng.next() * 5) * u) {
        if (rng.next() < 0.55)
          dots.push(`M${f(x)} ${f(y)} a${f(1.4 * u)} ${f(1.2 * u)} 0 1 0 0.01 0`);
      }
    }
    parts.push(
      `<path d="${dots.join(' ')}" clip-path="url(#${clip})" fill="${mix(color, P.navy, 0.22)}" opacity="0.4"/>`,
    );
  }

  // Shadowed flanks facing away from the sun, then light along the crest.
  const flanks = shadowFlanks(r, 26 * u * (layer.ridge.kind === 'peaks' ? 1.4 : 0.8));
  if (flanks) {
    parts.push(
      `<path d="${flanks}" fill="${mix(color, P.navyDeep, 0.25)}" opacity="${(0.28 + layer.depth * 0.25).toFixed(2)}"/>`,
    );
  }
  if (layer.snow !== undefined || (layer.cones ?? []).some((c) => c.snow)) {
    const height =
      (layer.cones ?? []).reduce((m, c) => Math.max(m, c.height), layer.ridge.height) * lift;
    const line = base - height * u * (layer.snow ?? 0.62);
    const snow = mix(P.white, sky.haze, air * 0.5);
    const cap = snowCap(r, line, u, index * 13 + 1);
    if (cap) {
      parts.push(`<path d="${cap}" fill="${litColor(snow, sky)}"/>`);
      const capShade = shadowFlanks(r, 18 * u);
      if (capShade) {
        defs.push(`<clipPath id="${gid}-snow"><path d="${cap}"/></clipPath>`);
        parts.push(
          `<path d="${capShade}" clip-path="url(#${gid}-snow)" fill="${mix(P.cobalt, sky.haze, 0.55)}" opacity="0.4"/>`,
        );
      }
    }
  }
  parts.push(
    `<path d="${ridgeLine(r)}" fill="none" stroke="${sky.rim}" stroke-width="${f(Math.max(0.8, 1.1 * u))}" stroke-linejoin="round" opacity="${((0.2 + layer.depth * 0.25) * Number(byNight(sky, 1, 0.35))).toFixed(2)}"/>`,
  );
  for (const cone of layer.cones ?? []) {
    if (cone.smoke) parts.push(smoke(cone.at * w, base - cone.height * lift * u, u, sky));
  }
  if (layer.plants) {
    const { kind, every, size } = layer.plants;
    const rng = createRng(index * 41 + 7);
    const points: [number, number, number][] = [];
    for (let x = rng.next() * every * u; x < w; x += every * u * (0.6 + rng.next() * 0.8)) {
      const s = size * u * (0.75 + rng.next() * 0.5);
      points.push([x, heightAt(r, x) + s * 0.18, s]);
      if (rng.next() < 0.35)
        points.push([x + s * 0.5, heightAt(r, x + s * 0.5) + s * 0.25, s * 0.8]);
    }
    parts.push(plantRow(kind, points, mix(color, P.navyDeep, 0.2 + layer.depth * 0.15)));
  }
  return { svg: parts.join(''), painted: { ridge: r, color, base } };
}

function smoke(x: number, y: number, u: number, sky: Sky): string {
  const puffs = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    return `<circle cx="${f(x + t * 46 * u)}" cy="${f(y - 6 * u - t * 26 * u + Math.sin(t * 5) * 3 * u)}" r="${f((3 + t * 9) * u)}"/>`;
  }).join('');
  return `<g class="world-smoke" fill="${mix(sky.clouds, P.sandDark, 0.25)}" opacity="${byNight(sky, 0.45, 0.18)}">${puffs}</g>`;
}

function mistBand(
  id: string,
  defs: string[],
  sky: Sky,
  w: number,
  base: number,
  u: number,
  index: number,
  ridgeTop: number,
): string {
  const gid = `${id}-mist${index}`;
  defs.push(
    `<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${sky.haze}" stop-opacity="0"/>` +
      `<stop offset="1" stop-color="${sky.haze}" stop-opacity="0.6"/>` +
      `</linearGradient>`,
    `<linearGradient id="${gid}-gold" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${mix(P.saffron, P.creamLight, 0.35)}"/>` +
      `<stop offset="1" stop-color="${mix(P.saffron, P.sandDark, 0.2)}"/>` +
      `</linearGradient>`,
  );
  // Gold cloud bars, as on Kyoto folding screens, lying across the foot of the range.
  const rng = createRng(index * 53 + 11);
  const bars: string[] = [];
  const y0 = ridgeTop + (base - ridgeTop) * 0.55;
  for (let i = 0; i < 2 + Math.round(w / 500); i++) {
    const x = rng.next() * w * 1.1 - w * 0.15;
    const len = (90 + rng.next() * 140) * u;
    const y = y0 + (rng.next() - 0.5) * 10 * u;
    const th = (6 + rng.next() * 3) * u;
    bars.push(
      `<path d="M${f(x)} ${f(y + th)} Q${f(x - th * 0.6)} ${f(y + th / 2)} ${f(x)} ${f(y)} H${f(x + len * 0.6)} Q${f(x + len * 0.66)} ${f(y - th * 0.6)} ${f(x + len * 0.74)} ${f(y)} H${f(x + len)} Q${f(x + len + th * 0.6)} ${f(y + th / 2)} ${f(x + len)} ${f(y + th)} Z"/>`,
    );
  }
  return (
    `<rect y="${f(base - 22 * u)}" width="${f(w)}" height="${f(24 * u)}" fill="url(#${gid})"/>` +
    `<g fill="url(#${gid}-gold)" opacity="${byNight(sky, 0.62, 0.2)}">${bars.join('')}</g>`
  );
}

// ---- water ------------------------------------------------------------------------------

function water(
  id: string,
  defs: string[],
  land: Landscape,
  sky: Sky,
  w: number,
  top: number,
  bottom: number,
  sunX: number,
  u: number,
  beyond: readonly Painted[],
  rng: Rng,
): string {
  const base = litColor(land.water!.color, sky);
  const gid = `${id}-water`;
  defs.push(
    `<linearGradient id="${gid}" x1="0" y1="${f(top)}" x2="0" y2="${f(bottom + 30 * u)}" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0" stop-color="${mix(base, sky.low, 0.55)}"/>` +
      `<stop offset="0.5" stop-color="${mix(base, sky.mid, 0.2)}"/>` +
      `<stop offset="1" stop-color="${mix(base, P.navy, 0.25)}"/>` +
      `</linearGradient>`,
  );
  const parts = [
    `<rect y="${f(top)}" width="${f(w)}" height="${f(bottom - top + 60 * u)}" fill="url(#${gid})"/>`,
  ];
  // The far shore mirrored in still water.
  const far = beyond.at(-1);
  if (far) {
    defs.push(
      `<clipPath id="${gid}-clip"><rect y="${f(top)}" width="${f(w)}" height="${f(bottom - top + 60 * u)}"/></clipPath>`,
    );
    parts.push(
      `<g clip-path="url(#${gid}-clip)" opacity="0.28"><path d="${ridgeShape(far.ridge, far.base + 400)}" fill="${far.color}" transform="translate(0 ${f(top * 2)}) scale(1 -1)"/></g>`,
    );
  }
  // The sun's path: short bright strokes, wider and sparser toward the viewer.
  const glint: string[] = [];
  for (let y = top + 2 * u; y < bottom + 40 * u; y += 2.6 * u) {
    const t = (y - top) / (bottom - top + 40 * u);
    if (rng.next() < 0.25) continue;
    const half = (4 + t * 26) * u * (0.4 + rng.next() * 0.8);
    const cx = sunX + (rng.next() - 0.5) * (8 + t * 30) * u;
    glint.push(`M${f(cx - half)} ${f(y)} H${f(cx + half)}`);
  }
  parts.push(
    `<path d="${glint.join(' ')}" stroke="${sky.rim}" stroke-width="${f(1.1 * u)}" stroke-linecap="round" opacity="${byNight(sky, 0.55, 0.35)}"/>`,
  );
  // Ripples everywhere else.
  const ripples: string[] = [];
  for (let i = 0; i < Math.round(w / (14 * u)); i++) {
    const x = rng.next() * w;
    const y = top + rng.next() * (bottom - top + 30 * u);
    const len = (3 + rng.next() * 8) * u;
    ripples.push(`M${f(x)} ${f(y)} h${f(len)}`);
  }
  parts.push(
    `<path d="${ripples.join(' ')}" stroke="${mix(sky.rim, base, 0.3)}" stroke-width="${f(0.7 * u)}" stroke-linecap="round" opacity="0.4"/>`,
  );
  // A bright line where water meets the far shore.
  parts.push(
    `<rect y="${f(top)}" width="${f(w)}" height="${f(0.9 * u)}" fill="${sky.rim}" opacity="0.35"/>`,
  );
  return parts.join('');
}

function landmarksOn(
  land: Landscape,
  which: (k: Landmark) => boolean,
  sky: Sky,
  w: number,
  u: number,
  o: WorldOptions,
  r: Ridge | undefined,
  waterTop: number | undefined,
  horizon: number,
  rng: Rng,
  depth = 0.3,
): string {
  const air = aerial(depth);
  const color = litColor(mix(mix(P.navy, P.sandDark, 0.4), sky.haze, air), sky);
  const light = litColor(mix(P.creamLight, sky.haze, air * 0.7), sky);
  const ctx: LandmarkContext = {
    width: w,
    unit: u,
    color,
    light,
    ridge: r,
    waterTop,
    waterBottom: horizon,
    avoid: o.avoid,
    seed: rng.int(1000),
    night: nightOf(sky),
  };
  return land.landmarks
    .filter(which)
    .map((k) => landmark(k, ctx))
    .join('');
}

// ---- near land ----------------------------------------------------------------------------

function nearLand(
  id: string,
  defs: string[],
  land: Landscape,
  sky: Sky,
  o: WorldOptions,
  rng: Rng,
): string {
  const { width: w, height: h, unit: u, horizon } = o;
  if (h - horizon < 2) return '';
  const near = litColor(land.ground, sky);
  const far = litColor(mix(land.groundFar, sky.haze, 0.25), sky);
  const gid = `${id}-land`;
  defs.push(
    `<linearGradient id="${gid}" x1="0" y1="${f(horizon)}" x2="0" y2="${f(h)}" gradientUnits="userSpaceOnUse">` +
      `<stop offset="0" stop-color="${far}"/>` +
      `<stop offset="1" stop-color="${mix(near, P.navyDeep, 0.08)}"/>` +
      `</linearGradient>`,
  );
  // The near land rolls gently instead of meeting the sky in a ruler line.
  const edge = ridge(
    { kind: 'hills', height: 4, frequency: 1.4, seed: 7 },
    w,
    horizon + 3 * u,
    u,
    8,
  );
  const parts = [`<path d="${ridgeShape(edge, h + 2)}" fill="url(#${gid})"/>`];
  const depth = h - horizon;

  // Behind the game and around the app, the land rolls away in layered hills.
  if (o.mode !== 'hero') {
    parts.push(rollingLand(id, defs, land, sky, o, rng));
    if (o.mode === 'backdrop' && w > 600) parts.push(framing(land, sky, o, rng));
    return parts.join('');
  }

  // Stripes of flower fields, narrow far away and wide near, as fields seen in perspective.
  if (land.fieldStripes && depth > 30 * u) {
    let y = horizon + 6 * u;
    let k = 0;
    let band = 2.4 * u;
    while (y < h) {
      const color = litColor(land.fieldStripes[k % land.fieldStripes.length]!, sky);
      parts.push(
        `<path d="M0 ${f(y)} Q${f(w / 2)} ${f(y - band * 0.6)} ${f(w)} ${f(y)} V${f(y + band)} Q${f(w / 2)} ${f(y + band * 0.4)} 0 ${f(y + band)} Z" fill="${color}" opacity="0.5"/>`,
      );
      y += band * 2.1;
      band *= 1.35;
      k++;
    }
  }
  // Polder canals: flat strips of sky-coloured water.
  if (land.canals && depth > 20 * u) {
    for (const t of [0.12, 0.34, 0.7]) {
      const y = horizon + depth * t;
      const th = (1 + t * 4) * u;
      parts.push(
        `<rect y="${f(y)}" width="${f(w)}" height="${f(th)}" fill="${mix(sky.low, P.turquoise, 0.25)}" opacity="0.85"/>`,
      );
      parts.push(
        `<rect y="${f(y)}" width="${f(w)}" height="${f(th * 0.3)}" fill="${sky.rim}" opacity="0.5"/>`,
      );
    }
  }
  return parts.join('');
}

/** The height of a ridge at x, read from its samples. */
function ridgeYAt(r: Ridge, x: number): number {
  const step = r.xs[1]! - r.xs[0]!;
  const i = Math.max(0, Math.min(r.xs.length - 2, Math.floor((x - r.xs[0]!) / step)));
  const t = (x - r.xs[i]!) / step;
  return r.ys[i]! + (r.ys[i + 1]! - r.ys[i]!) * Math.max(0, Math.min(1, t));
}

/** A ridge line moved down by dy, as an open path from left to right. */
function ridgePath(r: Ridge, dy = 0): string {
  return r.xs.map((x, i) => `${i ? 'L' : 'M'}${f(x)} ${f(r.ys[i]! + dy)}`).join('');
}

/**
 * The land between the horizon and the bottom of the screen, seen from the side: four
 * layers of rolling hills (or dunes), each nearer one fuller in colour and darker, a rim
 * of sunlight on every crest, haze pooled in the hollows between them and groves of the
 * city's own trees on the ridges. Flower fields and canals follow the curve of the hills.
 */
function rollingLand(
  id: string,
  defs: string[],
  land: Landscape,
  sky: Sky,
  o: WorldOptions,
  rng: Rng,
): string {
  const { width: w, height: h, unit: u, horizon } = o;
  const depth = h - horizon;
  if (depth < 12 * u) return '';
  const dunes = land.dunes === true;
  const night = nightOf(sky);
  const hidden = (x: number): boolean => (o.avoid ?? []).some(([a, b]) => x > a + 10 && x < b - 10);
  // Where each layer's crest sits, as a share of the land's depth, and how high it rolls.
  const tops = [0.04, 0.22, 0.44, 0.7];
  const heights = [12, 26, 42, 60];
  const farColor = mix(land.groundFar, sky.haze, 0.38);
  const nearColor = mix(land.ground, P.navyDeep, 0.12);
  const rim = mix(sky.halo, P.creamLight, 0.4);
  const parts: string[] = [];
  const ridges: Ridge[] = [];
  tops.forEach((top, k) => {
    const t = k / (tops.length - 1);
    const amp = heights[k]! * Math.min(1.4, Math.max(0.6, depth / (220 * u)));
    const base = horizon + depth * top + amp * u;
    const spec = {
      kind: 'hills' as const,
      height: amp,
      frequency: (dunes ? 0.9 : 1.25) - t * 0.55,
      seed: 300 + k * 17 + Math.round(rng.next() * 50),
    };
    const crest = ridge(spec, w, base, u, 6);
    ridges.push(crest);
    const color = litColor(mix(farColor, nearColor, t ** 0.9), sky);
    // Lit at the crest; low down, where the next hill hides it, mist pools in the hollow.
    const lit = mix(color, rim, 0.14 - t * 0.06);
    const hollow =
      k < tops.length - 1
        ? mix(color, sky.haze, byNightValue(sky, 0.42 - t * 0.12, 0.2))
        : mix(color, P.navyDeep, 0.14);
    const crestTop = Math.min(...crest.ys);
    const crestLow = Math.max(...crest.ys);
    const gid = `${id}-hill${k}`;
    const bottom =
      k < tops.length - 1 ? horizon + depth * tops[k + 1]! + heights[k + 1]! * u * 0.8 : h;
    defs.push(
      `<linearGradient id="${gid}" x1="0" y1="${f(crestTop)}" x2="0" y2="${f(Math.max(crestLow + 4 * u, bottom))}" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0" stop-color="${lit}"/><stop offset="0.35" stop-color="${color}"/><stop offset="1" stop-color="${hollow}"/></linearGradient>`,
    );
    // Delft's polder canals: a ribbon of sky-coloured water along the foot of the hill behind.
    if (land.canals && k === 2) {
      parts.push(
        `<path d="${ridgeShape({ xs: crest.xs, ys: crest.ys.map((y) => y - 3.2 * u) }, h + 2)}" fill="${litColor(mix(sky.low, P.turquoise, 0.3), sky)}"/>`,
        `<path d="${ridgePath(crest, -3.2 * u)}" fill="none" stroke="${sky.rim}" stroke-width="${f(0.8 * u)}" opacity="0.6"/>`,
      );
    }
    parts.push(`<path d="${ridgeShape(crest, h + 2)}" fill="url(#${gid})"/>`);
    // Flower fields as stripes that follow the hill, narrow on the far layer, wide near.
    if (land.fieldStripes && k === 2) {
      const clip = `${id}-clip${k}`;
      defs.push(`<clipPath id="${clip}"><path d="${ridgeShape(crest, h + 2)}"/></clipPath>`);
      const stripes: string[] = [];
      let dy = 5 * u;
      let band = 1.6 * u;
      let n = 0;
      while (dy < depth) {
        const c = litColor(mix(land.fieldStripes[n % land.fieldStripes.length]!, color, 0.35), sky);
        stripes.push(
          `<path d="${ridgePath(crest, dy)}" fill="none" stroke="${c}" stroke-width="${f(band)}" stroke-linejoin="round"/>`,
        );
        dy += band * 2.6;
        band *= 1.22;
        n++;
      }
      parts.push(
        `<g clip-path="url(#${clip})" opacity="${(0.5 - night * 0.25).toFixed(2)}">${stripes.join('')}</g>`,
      );
    }
    // Sunlight catching the crest.
    if (k < tops.length - 1)
      parts.push(
        `<path d="${ridgePath(crest)}" fill="none" stroke="${rim}" stroke-width="${f((0.7 + t * 0.7) * u)}" stroke-linecap="round" opacity="${(0.4 * (1 - night * 0.7)).toFixed(2)}"/>`,
      );
    // Groves along the crest, in the city's own trees, larger on nearer layers.
    if (k < 3 && !dunes) {
      const kinds = land.framing;
      const size = [9, 16, 27][k]! * u;
      const body = litColor(mix(mix(color, P.navyDeep, 0.38), P.green, 0.18), sky);
      const sunlit = litColor(mix(mix(color, P.green, 0.25), rim, 0.22), sky);
      const groves = Math.max(2, Math.round(w / ((130 - k * 20) * u)));
      const trees: string[] = [];
      const lights: string[] = [];
      for (let g = 0; g < groves; g++) {
        const cx = ((g + 0.2 + rng.next() * 0.6) / groves) * w;
        const count = 1 + rng.int(k === 2 ? 3 : 5);
        const kind = kinds[rng.int(kinds.length)]!;
        for (let i = 0; i < count; i++) {
          const x = cx + (i - count / 2) * size * (0.38 + rng.next() * 0.2);
          if (hidden(x)) continue;
          const s = size * (0.7 + rng.next() * 0.5);
          const tree = groveTree(kind, x, ridgeYAt(crest, x) + s * 0.06, s, rng.int(97));
          trees.push(tree.body);
          lights.push(tree.light);
        }
      }
      if (trees.length) {
        parts.push(
          `<path d="${trees.join(' ')}" fill="${body}"/>`,
          `<path d="${lights.join(' ')}" fill="${sunlit}" opacity="${(0.7 * (1 - night * 0.8)).toFixed(2)}"/>`,
        );
      }
    } else if (dunes && k < 3) {
      // Palms in a few oases along the dunes.
      const size = [9, 15, 24][k]! * u;
      const body = litColor(mix(mix(color, P.navyDeep, 0.4), P.green, 0.3), sky);
      const trees: string[] = [];
      const oases = 1 + rng.int(2);
      for (let g = 0; g < oases; g++) {
        const cx = (0.15 + rng.next() * 0.7) * w;
        for (let i = 0; i < 3; i++) {
          const x = cx + (i - 1) * size * 0.5;
          if (hidden(x)) continue;
          trees.push(
            groveTree(
              'palm',
              x,
              ridgeYAt(crest, x) + size * 0.06,
              size * (0.8 + rng.next() * 0.4),
              rng.int(97),
            ).body,
          );
        }
      }
      if (trees.length) parts.push(`<path d="${trees.join(' ')}" fill="${body}"/>`);
    }
  });
  // A few flowers and blades of grass on the nearest slope only.
  const nearest = ridges.at(-1)!;
  const blades: string[] = [];
  const blooms: string[] = [];
  const grass = litColor(mix(nearColor, P.green, 0.3), sky);
  const count = Math.round(w / (14 * u));
  for (let i = 0; i < count; i++) {
    const x = rng.next() * w;
    const y = ridgeYAt(nearest, x) + (4 + rng.next() * (h - horizon) * 0.3) * 1;
    if (y > h) continue;
    const s = (3 + rng.next() * 3) * u;
    blades.push(
      `M${f(x)} ${f(y)} q${f(s * 0.15)} ${f(-s * 0.7)} ${f(s * 0.5)} ${f(-s)} q${f(-s * 0.15)} ${f(s * 0.5)} ${f(-s * 0.2)} ${f(s)} Z`,
    );
    if (!dunes && rng.next() < 0.35) {
      const c = land.flowers[rng.int(land.flowers.length)]!;
      blooms.push(
        `<circle cx="${f(x + s * 0.5)}" cy="${f(y - s)}" r="${f(s * 0.18)}" fill="${litColor(c, sky)}"/>`,
      );
    }
  }
  parts.push(`<path d="${blades.join(' ')}" fill="${grass}" opacity="0.7"/>`, blooms.join(''));
  return parts.join('');
}

function framing(land: Landscape, sky: Sky, o: WorldOptions, rng: Rng): string {
  const { width: w, height: h } = o;
  const avoid = o.avoid?.[0];
  const left = avoid ? avoid[0] : w * 0.35;
  const right = avoid ? avoid[1] : w * 0.65;
  const body = litColor(mix(P.green, P.navy, 0.3), sky);
  const light = litColor(mix(P.green, P.saffron, 0.35), sky);
  const blossom = land.blossom ? litColor(land.blossom, sky) : undefined;
  const parts: string[] = [];
  const place = (x: number, size: number, kind: Plant): void => {
    const plantBody = kind === 'olive' ? litColor(mix(P.green, P.sandDark, 0.4), sky) : body;
    const bloom =
      kind === 'cherry' || kind === 'jacaranda' || kind === 'plane' ? blossom : undefined;
    parts.push(plantNear(kind, x, h + size * 0.02, size, plantBody, light, bloom));
  };
  const kinds = land.framing;
  // Two or three trees on each side, the biggest at the outer edge.
  const sides: [number, number][] = [
    [0, left],
    [right, w],
  ];
  sides.forEach(([a, b], side) => {
    const span = b - a;
    if (span < 80) return;
    const n = span > 420 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const t = side === 0 ? i / n : 1 - i / n;
      const x =
        a + span * (side === 0 ? 0.08 + t * 0.7 : 0.22 + (1 - t) * 0.7) + (rng.next() - 0.5) * 20;
      const size = h * (0.42 - i * 0.09) * (0.9 + rng.next() * 0.2);
      place(x, size, kinds[(i + side) % kinds.length]!);
    }
  });
  return parts.join('');
}

// ---- birds ---------------------------------------------------------------------------------

function birds(
  kind: Landscape['birds'],
  sky: Sky,
  w: number,
  bottom: number,
  u: number,
  rng: Rng,
  sunX: number,
): string {
  if (nightOf(sky) > 0.6) return '';
  const color = mix(P.navy, sky.haze, 0.25);
  const cx = sunX > w / 2 ? w * 0.3 : w * 0.66;
  const cy = bottom * 0.38;
  const items: string[] = [];
  if (kind === 'condor') {
    const s = 1.6 * u;
    return `<g class="world-birds"><path d="M${f(cx)} ${f(cy)} q${f(-14 * s)} ${f(-6 * s)} ${f(-26 * s)} ${f(-1 * s)} q${f(10 * s)} ${f(0)} ${f(16 * s)} ${f(3 * s)} q${f(5 * s)} ${f(1 * s)} ${f(10 * s)} ${f(3 * s)} q${f(5 * s)} ${f(-2 * s)} ${f(10 * s)} ${f(-3 * s)} q${f(6 * s)} ${f(-3 * s)} ${f(16 * s)} ${f(-3 * s)} q${f(-12 * s)} ${f(-5 * s)} ${f(-26 * s)} ${f(1 * s)} Z" fill="${color}"/></g>`;
  }
  const n = kind === 'cranes' || kind === 'storks' ? 5 : 7;
  for (let i = 0; i < n; i++) {
    // A loose V.
    const side = i % 2 === 0 ? 1 : -1;
    const rank = Math.ceil(i / 2);
    const x = cx + side * rank * 9 * u + (rng.next() - 0.5) * 3 * u;
    const y = cy + rank * 5 * u + (rng.next() - 0.5) * 3 * u;
    const s = (kind === 'gulls' || kind === 'swallows' ? 3.2 : 4.2) * u * (0.85 + rng.next() * 0.3);
    if (kind === 'cranes' || kind === 'storks' || kind === 'ibis') {
      // Long neck, long legs, broad wings.
      items.push(
        `<path d="M${f(x - s * 1.6)} ${f(y - s * 0.1)} L${f(x + s * 1.4)} ${f(y)} M${f(x)} ${f(y)} q${f(-s * 0.6)} ${f(-s * 1.2)} ${f(-s * 1.4)} ${f(-s * 1.4)} M${f(x)} ${f(y)} q${f(s * 0.6)} ${f(-s * 1.1)} ${f(s * 1.5)} ${f(-s * 1.2)}" fill="none" stroke="${color}" stroke-width="${f(0.8 * u)}" stroke-linecap="round"/>`,
      );
    } else {
      items.push(
        `<path d="M${f(x - s)} ${f(y)} q${f(s * 0.5)} ${f(-s * 0.7)} ${f(s)} 0 q${f(s * 0.5)} ${f(-s * 0.7)} ${f(s)} 0" fill="none" stroke="${color}" stroke-width="${f(0.8 * u)}" stroke-linecap="round"/>`,
      );
    }
  }
  return `<g class="world-birds">${items.join('')}</g>`;
}
