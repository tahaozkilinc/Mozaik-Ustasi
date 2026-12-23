import { GROUND_CELL, type MosaicStyle } from '../level';
import type { Rng } from '../rng';

/**
 * Original motifs built from simple geometry on a square grid. Each generator returns
 * "role" numbers (0 = ground, 1..n = colour role); the level generator maps roles to a
 * palette. Sizes are odd so every motif has a true centre cell.
 */
type RoleGrid = number[][];

interface Point {
  readonly dx: number;
  readonly dy: number;
  readonly radius: number;
  readonly angle: number;
  readonly manhattan: number;
  readonly chebyshev: number;
}

function forEachCell(size: number, paint: (p: Point) => number): RoleGrid {
  const center = (size - 1) / 2;
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const dx = x - center;
      const dy = y - center;
      return paint({
        dx,
        dy,
        radius: Math.hypot(dx, dy),
        angle: Math.atan2(dy, dx),
        manhattan: Math.abs(dx) + Math.abs(dy),
        chebyshev: Math.max(Math.abs(dx), Math.abs(dy)),
      });
    }),
  );
}

/** Folds an angle into one petal sector so petals can be drawn with one test. */
function sectorOffset(angle: number, petals: number, phase: number): number {
  const sector = (Math.PI * 2) / petals;
  const shifted = (((angle - phase) % sector) + sector) % sector;
  return Math.abs(shifted - sector / 2) / (sector / 2);
}

function cycle(roles: number, index: number): number {
  return (index % roles) + 1;
}

/** A stepped "eye" medallion with diagonal ram-horn arms and a notched border. */
function kilim(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  // Bands narrower than two cells only touch diagonally and read as a chequer, not a lozenge.
  const bandWidth = rng.pick([2, 3]);
  const period = bandWidth + 1;
  const arms = rng.chance(0.75);
  // The last role is kept for the border so the frame always contrasts with the field.
  const fieldRoles = Math.max(1, roles - 1);
  return forEachCell(size, ({ dx, dy, manhattan, chebyshev }) => {
    if (chebyshev === half) return (Math.abs(dx) + Math.abs(dy)) % 3 === 0 ? 0 : roles;
    if (manhattan <= half) {
      if (manhattan % period === bandWidth) return 0;
      return cycle(fieldRoles, Math.floor(manhattan / period));
    }
    if (arms && Math.abs(dx) === Math.abs(dy)) return cycle(fieldRoles, 1);
    if (arms && (Math.abs(dx) === Math.abs(dy) + 1 || Math.abs(dy) === Math.abs(dx) + 1)) {
      return manhattan > half + 2 ? cycle(fieldRoles, 2) : 0;
    }
    return 0;
  });
}

/** Concentric frames, a chequer band and a central lozenge, as on Roman floors. */
function roman(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const checkerRing = half - 1;
  const lozenge = Math.max(2, half - 2);
  const centerCross = rng.chance(0.5);
  return forEachCell(size, ({ dx, dy, manhattan, chebyshev }) => {
    if (chebyshev === half) return 1;
    if (chebyshev === checkerRing) return (dx + dy) % 2 === 0 ? cycle(roles, 1) : 0;
    if (manhattan === lozenge) return cycle(roles, 2);
    if (manhattan < lozenge) {
      if (centerCross && (dx === 0 || dy === 0)) return cycle(roles, 3);
      if (manhattan <= 1) return cycle(roles, 4);
      return manhattan % 2 === 0 ? cycle(roles, 3) : 0;
    }
    // Corner fans between the lozenge and the frame.
    const cornerDistance = Math.hypot(Math.abs(dx) - half, Math.abs(dy) - half);
    if (cornerDistance < half - lozenge + 0.6) return cycle(roles, 5);
    return 0;
  });
}

/** Byzantine opus sectile: a large roundel with four satellites, joined by bands. */
function opus(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const outer = half * 0.62;
  const satellite = Math.max(1.2, half * 0.28);
  const corner = half * 0.72;
  const bands = rng.chance(0.6);
  return forEachCell(size, ({ dx, dy, radius }) => {
    for (const [cx, cy] of [
      [corner, corner],
      [-corner, corner],
      [corner, -corner],
      [-corner, -corner],
    ] as const) {
      const r = Math.hypot(dx - cx, dy - cy);
      if (r < satellite - 0.6) return cycle(roles, 3);
      if (r < satellite + 0.4) return cycle(roles, 2);
    }
    if (radius < 1.1) return cycle(roles, 4);
    if (radius < outer - 1) return Math.round(radius) % 2 === 0 ? cycle(roles, 0) : cycle(roles, 4);
    if (radius < outer + 0.3) return cycle(roles, 1);
    if (bands && (Math.abs(dx) <= 0.5 || Math.abs(dy) <= 0.5)) return cycle(roles, 5);
    return 0;
  });
}

/** Seljuk eight-pointed star: two crossed squares around an octagonal heart. */
function seljuk(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const reach = half * rng.pick([0.68, 0.75]);
  const diamond = reach * 1.35;
  return forEachCell(size, ({ dx, dy, manhattan, chebyshev }) => {
    const inSquare = chebyshev <= reach;
    const inDiamond = manhattan <= diamond;
    const inStar = inSquare || inDiamond;
    const onEdge =
      inStar && (Math.abs(chebyshev - reach) < 0.6 || Math.abs(manhattan - diamond) < 0.8);
    if (
      onEdge &&
      !(inSquare && inDiamond && chebyshev < reach - 0.5 && manhattan < diamond - 0.7)
    ) {
      return cycle(roles, 0);
    }
    if (inSquare && inDiamond) {
      if (Math.max(chebyshev, manhattan / 1.4) < reach * 0.45) return cycle(roles, 2);
      return cycle(roles, 1);
    }
    if (inStar) return cycle(roles, 3);
    // Small crosses tile the field around the star.
    if ((Math.abs(dx) + Math.abs(dy)) % 4 === 0 && chebyshev > reach + 1) return cycle(roles, 4);
    return 0;
  });
}

/** Iznik rosette: tulip petals, saz leaves between them and a beaded rim. */
function iznik(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const petals = rng.pick([4, 6, 8]);
  const heart = half * 0.24;
  const petalEnd = half * 0.82;
  const phase = rng.chance(0.5) ? 0 : Math.PI / petals;
  return forEachCell(size, ({ radius, angle, chebyshev, dx, dy }) => {
    if (chebyshev === half) return (Math.abs(dx) + Math.abs(dy)) % 2 === 0 ? cycle(roles, 4) : 0;
    if (radius <= heart) return cycle(roles, 2);
    if (radius <= heart + 0.9) return cycle(roles, 0);
    const offset = sectorOffset(angle, petals, phase);
    const along = (radius - heart) / (petalEnd - heart);
    // Tulip silhouette: widest at two thirds, pinched at the tip.
    const width = 0.95 * Math.sin(Math.PI * Math.min(1, along * 0.9 + 0.05));
    if (along <= 1 && offset >= 1 - width) {
      return offset > 1 - width * 0.45 ? cycle(roles, 1) : cycle(roles, 0);
    }
    const leaf = sectorOffset(angle, petals, phase + Math.PI / petals);
    if (along > 0.35 && along < 1.05 && leaf > 0.82) return cycle(roles, 3);
    return 0;
  });
}

/** Fez zellige: a lattice of small eight-pointed stars with diamonds between them. */
function zellige(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const period = 4;
  const tips = rng.chance(0.6);
  return forEachCell(size, ({ dx, dy, chebyshev }) => {
    if (chebyshev === half) return (Math.abs(dx) + Math.abs(dy)) % 2 === 0 ? cycle(roles, 4) : 0;
    const ix = Math.round(dx / period);
    const iy = Math.round(dy / period);
    const lx = Math.abs(dx - ix * period);
    const ly = Math.abs(dy - iy * period);
    const starRole = (ix + iy) % 2 === 0 ? 1 : 2;
    if (lx === 0 && ly === 0) return cycle(roles, 0);
    if (Math.max(lx, ly) <= 1) return cycle(roles, starRole);
    if (tips && lx + ly === 2 && (lx === 0 || ly === 0)) return cycle(roles, starRole);
    if (lx === period / 2 && ly === period / 2) return cycle(roles, 3);
    return 0;
  });
}

/** Lisbon azulejo panel: corner quarter-circles, a four-petal rosette and a ruled cross. */
function azulejo(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const corner = half * 0.62;
  const heart = Math.max(1, half * 0.2);
  const petalEnd = half * 0.62;
  const cross = rng.chance(0.65);
  return forEachCell(size, ({ dx, dy, radius, angle, chebyshev }) => {
    if (chebyshev === half) return (dx + dy) % 2 === 0 ? cycle(roles, 5) : 0;
    const cornerDistance = Math.hypot(half - Math.abs(dx), half - Math.abs(dy));
    if (cornerDistance <= corner - 1.2) return cycle(roles, 1);
    if (cornerDistance <= corner) return cycle(roles, 0);
    if (radius <= heart) return cycle(roles, 3);
    const along = (radius - heart) / (petalEnd - heart);
    const offset = sectorOffset(angle, 4, Math.PI / 4);
    if (along <= 1 && offset >= 1 - 0.85 * Math.sin(Math.PI * Math.min(1, along))) {
      return cycle(roles, 2);
    }
    if (cross && (dx === 0 || dy === 0)) return cycle(roles, 4);
    return 0;
  });
}

/** Puebla Talavera: a bold flower with alternating petals, a dotted ring and corner buds. */
function talavera(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const petals = rng.pick([6, 8]);
  const heart = Math.max(1, half * 0.22);
  const petalEnd = half * 0.7;
  const sector = (Math.PI * 2) / petals;
  return forEachCell(size, ({ dx, dy, radius, angle, chebyshev }) => {
    if (chebyshev === half) return cycle(roles, 4);
    if (chebyshev === half - 1 && (Math.abs(dx) + Math.abs(dy)) % 2 === 1) return cycle(roles, 4);
    if (radius <= heart) return cycle(roles, 0);
    const along = (radius - heart) / (petalEnd - heart);
    const offset = sectorOffset(angle, petals, 0);
    if (along <= 1 && offset >= 1 - 0.9 * Math.sin(Math.PI * Math.min(1, along * 0.85 + 0.1))) {
      const index = Math.floor((((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / sector);
      return cycle(roles, index % 2 === 0 ? 1 : 2);
    }
    if (Math.abs(radius - (petalEnd + 1.2)) < 0.5 && sectorOffset(angle, petals * 2, 0) > 0.6) {
      return cycle(roles, 3);
    }
    const budDistance = Math.hypot(half - 1.8 - Math.abs(dx), half - 1.8 - Math.abs(dy));
    if (budDistance < 1.2) return cycle(roles, 5);
    return 0;
  });
}

/** Kyoto seigaiha: overlapping wave scales in rows, with a round crest at the centre. */
function seigaiha(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const scale = size >= 13 ? 3 : 2.5;
  const crest = half * rng.pick([0.3, 0.38]);
  const centres: { x: number; y: number; row: number }[] = [];
  for (let row = -1; row * (scale / 1.5) <= size + scale; row++) {
    const offset = row % 2 === 0 ? 0 : scale;
    for (let x = -scale * 2 + offset; x <= size + scale * 2; x += scale * 2) {
      centres.push({ x: x - half, y: row * (scale / 1.5) - half, row });
    }
  }
  centres.sort((a, b) => b.y - a.y);
  return forEachCell(size, ({ dx, dy, radius, chebyshev }) => {
    if (chebyshev === half) return cycle(roles, 4);
    if (radius <= crest - 1) return cycle(roles, 5);
    if (radius <= crest) return cycle(roles, 0);
    for (const c of centres) {
      const r = Math.hypot(dx - c.x, dy - c.y);
      if (r > scale || dy > c.y + 0.5) continue;
      const ring = Math.floor(r);
      return cycle(roles, (ring % 2) + 2 * (Math.abs(c.row) % 2));
    }
    return 0;
  });
}

/** Samarkand girih: a diamond lattice of strapwork around an eight-pointed star. */
function girih(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const period = rng.pick([4, 6]);
  const star = half * rng.pick([0.38, 0.46]);
  const mod = (n: number): number => ((n % period) + period) % period;
  return forEachCell(size, ({ dx, dy, chebyshev, manhattan }) => {
    if (chebyshev === half) return cycle(roles, 4);
    if (chebyshev <= star * 0.45 && manhattan <= star * 0.6) return cycle(roles, 3);
    if (chebyshev <= star * 0.72 || manhattan <= star) return cycle(roles, 2);
    if (mod(dx + dy) === 0 || mod(dx - dy) === 0) return cycle(roles, 1);
    if (mod(dx + dy) === period / 2 && mod(dx - dy) === period / 2) return cycle(roles, 5);
    return 0;
  });
}

/** Delft tile: a ruled roundel holding a flower, with an "ox-head" ornament in each corner. */
function delft(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const ring = half * 0.66;
  const petals = rng.pick([4, 6]);
  return forEachCell(size, ({ dx, dy, radius, angle, chebyshev }) => {
    if (chebyshev === half) return cycle(roles, 4);
    if (Math.abs(radius - ring) < 0.55) return cycle(roles, 1);
    if (radius <= 1) return cycle(roles, 3);
    if (radius < ring - 1 && sectorOffset(angle, petals, 0) > 1 - 0.7 * (1 - radius / ring)) {
      return cycle(roles, 2);
    }
    const cx = half - Math.abs(dx);
    const cy = half - Math.abs(dy);
    if (cx + cy <= 3 && (cx === 1 || cy === 1)) return cycle(roles, 5);
    return 0;
  });
}

/** Jaipur jaali: a cusped arch screened with a pierced lattice, on a floral ground. */
function jaali(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const span = half * 0.62;
  const step = rng.pick([2, 3]);
  const mod = (n: number): number => ((n % step) + step) % step;
  return forEachCell(size, ({ dx, dy, chebyshev }) => {
    if (chebyshev === half) return cycle(roles, 4);
    if (dy >= half - 2) return cycle(roles, 5);
    const ax = Math.abs(dx);
    // The arch: straight jambs, then sides that lean in to a point near the top.
    const top = -half + 2 + (ax * ax) / span;
    const inside = ax <= span && dy >= top;
    const edge = inside && (ax >= span - 0.6 || dy - top < 1.1);
    if (edge) return cycle(roles, 2);
    if (inside) return mod(dx + dy) === 0 || mod(dx - dy) === 0 ? cycle(roles, 1) : 0;
    return (ax + dy) % 3 === 0 && ax > span + 1 ? cycle(roles, 3) : 0;
  });
}

/** Egyptian faience: registers of lotus and bud under a winged sun disk. */
function faience(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const period = rng.pick([3, 4]);
  const mod = (n: number): number => ((n % period) + period) % period;
  return forEachCell(size, ({ dx, dy, radius, chebyshev }) => {
    if (chebyshev === half) return cycle(roles, 4);
    const ady = Math.abs(dy);
    if (radius <= 1.2) return cycle(roles, 3);
    if (ady <= 1) return Math.abs(dx) % 2 === 0 ? cycle(roles, 2) : cycle(roles, 5);
    const local = (ady - 2) % 3;
    const column = mod(dx + half);
    if (local === 0) return column === 0 ? cycle(roles, 5) : cycle(roles, 3);
    if (local === 1) return column <= 1 ? cycle(roles, 1) : 0;
    return column === 0 ? cycle(roles, 1) : 0;
  });
}

/** Persian carpet: a stepped medallion with pendants, corner spandrels and a guarded border. */
function carpet(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const reach = half - 1.5;
  const corner = rng.pick([2, 3]);
  return forEachCell(size, ({ dx, dy, manhattan, chebyshev }) => {
    if (chebyshev === half) return cycle(roles, 5);
    if (chebyshev === half - 1) return manhattan % 2 === 0 ? cycle(roles, 4) : 0;
    if (manhattan <= reach * 0.3) return cycle(roles, 3);
    if (manhattan <= reach * 0.62) return cycle(roles, 2);
    if (Math.round(manhattan) === Math.round(reach)) return cycle(roles, 1);
    if (dx === 0 && Math.abs(dy) <= half - 2) return cycle(roles, 1);
    if (half - 1 - Math.abs(dx) + (half - 1 - Math.abs(dy)) <= corner) return cycle(roles, 1);
    if (Math.abs(dx) % 3 === 1 && Math.abs(dy) % 3 === 1 && manhattan > reach) {
      return cycle(roles, 4);
    }
    return 0;
  });
}

/** Andean tocapu: square blocks, each holding one small sign, between ruled lines. */
function tocapu(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  // Blocks must tile the grid exactly: 13 cells take 3x3 blocks, 11 take 4x4.
  const fitting = [3, 4, 5].filter((c) => (size - 1) % (c + 1) === 0);
  const cell = rng.pick(fitting.length > 0 ? fitting : [3]);
  const step = cell + 1;
  const shift = rng.int(4);
  return forEachCell(size, ({ dx, dy }) => {
    const x = dx + half;
    const y = dy + half;
    if (x % step === 0 || y % step === 0) return cycle(roles, 5);
    const bx = Math.floor(x / step);
    const by = Math.floor(y / step);
    const blocks = Math.floor((size - 1) / step);
    const mx = Math.min(bx, blocks - 1 - bx);
    const my = Math.min(by, blocks - 1 - by);
    const sign = (mx + my + shift) % 4;
    const lx = (x % step) - 1;
    const ly = (y % step) - 1;
    const mid = (cell - 1) / 2;
    const onCross = Math.abs(lx - mid) < 0.6 || Math.abs(ly - mid) < 0.6;
    switch (sign) {
      case 0:
        return onCross ? cycle(roles, 1) : 0;
      case 1:
        return (lx + ly) % 2 === 0 ? cycle(roles, 2) : 0;
      case 2:
        return Math.abs(lx - mid) + Math.abs(ly - mid) <= mid ? cycle(roles, 3) : cycle(roles, 4);
      default:
        return lx === ly || lx + ly === cell - 1 ? cycle(roles, 4) : 0;
    }
  });
}

/** Ravenna's starry vaults: gold stars on a deep field, a ringed medallion and a jewelled border. */
function tessera(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const ring = half * rng.pick([0.42, 0.5]);
  const starStep = rng.pick([3, 4]);
  const cross = rng.chance(0.5);
  return forEachCell(size, ({ dx, dy, radius, chebyshev }) => {
    if (chebyshev === half) return (dx + dy) % 2 === 0 ? cycle(roles, 0) : cycle(roles, 4);
    if (Math.abs(radius - ring) < 0.55) return cycle(roles, 3);
    if (radius < ring - 0.5) {
      if (cross && (dx === 0 || dy === 0)) return cycle(roles, 2);
      if (!cross && Math.abs(dx) === Math.abs(dy)) return cycle(roles, 2);
      return radius < 1.1 ? cycle(roles, 2) : cycle(roles, 1);
    }
    // Small four-point stars on a lattice, each a centre and its four neighbours.
    const sx = ((dx % starStep) + starStep) % starStep;
    const sy = ((dy % starStep) + starStep) % starStep;
    const onStar = (sx === 0 && sy === 0) || (sx === 0 && (sy === 1 || sy === starStep - 1));
    if (onStar && chebyshev < half - 0.5) return cycle(roles, 2);
    return cycle(roles, 1);
  });
}

/** Granada's cut-tile rosettes: an eight-pointed star whose rays run out to an interlaced frame. */
function alicatado(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  const reach = half * rng.pick([0.62, 0.7]);
  const diamond = reach * 1.4;
  const rays = rng.chance(0.6);
  return forEachCell(size, ({ dx, dy, manhattan, chebyshev }) => {
    if (chebyshev === half) return cycle(roles, 0);
    if (chebyshev === half - 1) return manhattan % 2 === 0 ? cycle(roles, 4) : 0;
    // Two crossed squares make the star; its heart is a smaller octagon.
    const inStar = chebyshev <= reach || manhattan <= diamond;
    const heart = Math.max(chebyshev, manhattan / 1.4) <= reach * 0.5;
    if (heart) return manhattan <= 1 ? cycle(roles, 3) : cycle(roles, 2);
    if (inStar) {
      const rim = Math.abs(chebyshev - reach) < 0.6 || Math.abs(manhattan - diamond) < 0.8;
      return rim ? 0 : cycle(roles, 1);
    }
    // Strapwork between the star points and the frame.
    if (rays && (dx === 0 || dy === 0)) return cycle(roles, 5);
    if (!rays && Math.abs(dx) === Math.abs(dy)) return cycle(roles, 5);
    return manhattan % 2 === 0 ? cycle(roles, 2) : 0;
  });
}

/** Javanese batik: the four-petalled kawung, or the diagonal parang band. */
function batik(size: number, roles: number, rng: Rng): RoleGrid {
  const half = (size - 1) / 2;
  if (rng.chance(0.5)) {
    const period = 6;
    return forEachCell(size, ({ dx, dy, chebyshev }) => {
      if (chebyshev === half) return cycle(roles, 4);
      // Offsets from the nearest lattice point, where four petals meet.
      const ox = ((dx + half + period / 2) % period) - period / 2;
      const oy = ((dy + half + period / 2) % period) - period / 2;
      if (ox === 0 && oy === 0) return cycle(roles, 2);
      if (Math.abs(ox) === Math.abs(oy) && Math.abs(ox) <= 2) return cycle(roles, 1);
      if (Math.abs(ox) + Math.abs(oy) === 3 && ox !== 0 && oy !== 0) return cycle(roles, 1);
      if (Math.abs(ox) === period / 2 && Math.abs(oy) === period / 2) return cycle(roles, 3);
      return 0;
    });
  }
  const width = rng.pick([3, 4]);
  return forEachCell(size, ({ dx, dy, chebyshev }) => {
    if (chebyshev === half) return cycle(roles, 4);
    const diagonal = dx + dy + size * 2;
    const band = Math.floor(diagonal / width);
    const inBand = diagonal % width;
    if (inBand === 0) return 0;
    // A small lozenge sits in every other step along the band.
    if (inBand === Math.floor(width / 2) && (((dx - dy) % 4) + 4) % 4 === 0) {
      return cycle(roles, 3);
    }
    return cycle(roles, band % 2 === 0 ? 1 : 2);
  });
}

/** Silhouette levels draw a landmark; see landmarks.ts. */
function silhouette(): RoleGrid {
  throw new Error('silhouette mosaics come from their landmark drawing');
}

/** Museum levels draw a fixed picture; see artifacts.ts. */
function museum(): RoleGrid {
  throw new Error('museum mosaics come from their artifact drawing');
}

const GENERATORS: Record<MosaicStyle, (size: number, roles: number, rng: Rng) => RoleGrid> = {
  kilim,
  roman,
  opus,
  seljuk,
  iznik,
  zellige,
  azulejo,
  talavera,
  seigaiha,
  girih,
  delft,
  jaali,
  faience,
  carpet,
  tocapu,
  tessera,
  alicatado,
  batik,
  silhouette,
  museum,
};

export interface MosaicPattern {
  readonly rows: string[];
  readonly colorCount: number;
}

const MIN_SPLIT_PART = 3;

/** Symmetric ways to cut one colour region in two; each keeps every mirror of the motif. */
const SPLITS: readonly ((dx: number, dy: number) => boolean)[] = [
  (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy)) % 2 === 1,
  (dx, dy) => (Math.abs(dx) + Math.abs(dy)) % 2 === 1,
  (dx, dy) => Math.abs(dx) === Math.abs(dy) || dx === 0 || dy === 0,
];

/**
 * Some motifs draw fewer regions than the level asks colours for. The largest region is
 * cut into rings or a chequer until the count is met, so colour count stays a real
 * difficulty dial instead of depending on which motif a chapter uses.
 */
function addRoles(grid: RoleGrid, wanted: number): void {
  const center = (grid.length - 1) / 2;
  const cells = (role: number): [number, number][] =>
    grid.flatMap((row, y) =>
      row.flatMap((r, x) => (r === role ? [[x, y] as [number, number]] : [])),
    );
  for (;;) {
    const used = [...new Set(grid.flat().filter((role) => role > 0))];
    if (used.length >= wanted) return;
    const fresh = Math.max(...used, 0) + 1;
    const bySize = used.map((role) => ({ role, cells: cells(role) }));
    bySize.sort((a, b) => b.cells.length - a.cells.length);
    let split = false;
    for (const region of bySize) {
      for (const inSecond of SPLITS) {
        const second = region.cells.filter(([x, y]) => inSecond(x - center, y - center));
        if (
          second.length < MIN_SPLIT_PART ||
          region.cells.length - second.length < MIN_SPLIT_PART
        ) {
          continue;
        }
        for (const [x, y] of second) (grid[y] as number[])[x] = fresh;
        split = true;
        break;
      }
      if (split) break;
    }
    if (!split) return;
  }
}

/** Drops unused roles so digits stay consecutive, then writes readable rows. */
export function generatePattern(
  style: MosaicStyle,
  size: number,
  roles: number,
  rng: Rng,
): MosaicPattern {
  if (size % 2 === 0) throw new Error('mosaic size must be odd');
  const grid = GENERATORS[style](size, roles, rng);
  addRoles(grid, roles);
  const used = [...new Set(grid.flat().filter((role) => role > 0))].sort((a, b) => a - b);
  const digit = new Map(used.map((role, index) => [role, String(index + 1)]));
  const rows = grid.map((row) => row.map((role) => digit.get(role) ?? GROUND_CELL).join(''));
  return { rows, colorCount: used.length };
}
