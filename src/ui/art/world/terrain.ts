import { createRng } from '../../../core/rng';

/*
 * Ridgelines for the world painter. Each is a row of heights across the full width,
 * built from smooth value noise, then shaped: sharp peaks, round hills, wind-blown dunes,
 * or a near-flat polder. Heights are in pixels above the range's base line.
 */

export type RidgeKind = 'peaks' | 'hills' | 'dunes' | 'flat' | 'mesa';

export interface RidgeSpec {
  readonly kind: RidgeKind;
  /** Tallest point, in scene units above the base. */
  readonly height: number;
  /** Features per 1000 px: higher is busier. */
  readonly frequency: number;
  readonly seed: number;
}

export interface Ridge {
  readonly xs: readonly number[];
  readonly ys: readonly number[];
}

function valueNoise(seed: number, count: number): (x: number) => number {
  const rng = createRng(seed);
  const values = Array.from({ length: count + 2 }, () => rng.next());
  return (x: number): number => {
    const i = Math.floor(x);
    const f = x - i;
    const a = values[((i % count) + count) % count] ?? 0;
    const b = values[(((i + 1) % count) + count) % count] ?? 0;
    const t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  };
}

/** Sum of noise octaves in 0..1. */
function fractal(seed: number, octaves: number): (x: number) => number {
  const layers = Array.from({ length: octaves }, (_, i) => valueNoise(seed * 31 + i * 7, 64));
  return (x: number): number => {
    let sum = 0;
    let weight = 0;
    let amp = 1;
    let freq = 1;
    for (const layer of layers) {
      sum += layer(x * freq) * amp;
      weight += amp;
      amp *= 0.5;
      freq *= 2.1;
    }
    return sum / weight;
  };
}

/** Heights across [0, width], sampled every `step` px; the base line is y = base. */
export function ridge(spec: RidgeSpec, width: number, base: number, unit: number, step = 4): Ridge {
  const { kind, height, frequency, seed } = spec;
  const amp = height * unit;
  const scale = frequency / 1000;
  const octaves = kind === 'peaks' ? 5 : kind === 'hills' ? 3 : kind === 'dunes' ? 2 : 2;
  const noise = fractal(seed, octaves);
  const broad = fractal(seed + 101, 2);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let x = -step; x <= width + step; x += step) {
    const u = (x / unit) * scale * 10;
    let h: number;
    switch (kind) {
      case 'peaks': {
        // A broad massif with ridged crests on it: sharp tops, soft valleys, real bulk.
        const ridged = 1 - Math.abs(noise(u) * 2 - 1);
        const mass = broad(u * 0.32);
        h = 0.18 + mass * 0.5 + ridged ** 2.2 * 0.42 * (0.4 + mass);
        h = Math.min(1, h * 0.92);
        break;
      }
      case 'hills':
        h = 0.15 + noise(u) * 0.62 + broad(u * 0.4) * 0.23;
        break;
      case 'dunes': {
        // Gentle windward slope, steep lee face: a sawtooth softened by noise.
        const phase = (u * 0.8 + noise(u * 0.5) * 1.2) % 1;
        const saw = phase < 0.78 ? phase / 0.78 : (1 - phase) / 0.22;
        h = saw * (0.55 + noise(u * 0.3) * 0.45);
        break;
      }
      case 'mesa': {
        const n = noise(u);
        h = Math.min(1, Math.max(0, (n - 0.35) * 3.2)) ** 0.7;
        break;
      }
      case 'flat':
        h = 0.08 + noise(u * 3) * 0.12;
        break;
    }
    xs.push(x);
    ys.push(base - h * amp);
  }
  return { xs, ys };
}

/** A cone with a notch at the top raised into a ridge: volcanoes and lone peaks. */
export function raiseCone(
  r: Ridge,
  cx: number,
  footY: number,
  peakY: number,
  halfWidth: number,
  crater = 0.06,
): Ridge {
  const ys = r.ys.map((y, i) => {
    const d = Math.abs((r.xs[i] ?? 0) - cx) / halfWidth;
    if (d >= 1) return y;
    // Concave flanks, as volcanoes rise.
    const cone = (1 - d) ** 1.7;
    const notch = d < crater ? (crater - d) * 1.6 : 0;
    return Math.min(y, footY - (footY - peakY) * (cone - notch));
  });
  return { xs: r.xs, ys };
}

export function ridgeLine(r: Ridge): string {
  return r.xs
    .map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${(r.ys[i] ?? 0).toFixed(1)}`)
    .join(' ');
}

/** The ridge as a filled shape down to `bottom`. */
export function ridgeShape(r: Ridge, bottom: number): string {
  const first = r.xs[0] ?? 0;
  const last = r.xs[r.xs.length - 1] ?? 0;
  return `${ridgeLine(r)} L${last.toFixed(1)} ${bottom.toFixed(1)} L${first.toFixed(1)} ${bottom.toFixed(1)} Z`;
}

/** Height of the ridge at x, interpolated. */
export function heightAt(r: Ridge, x: number): number {
  const step = (r.xs[1] ?? 1) - (r.xs[0] ?? 0);
  const i = Math.max(0, Math.min(r.xs.length - 2, Math.floor((x - (r.xs[0] ?? 0)) / step)));
  const x0 = r.xs[i] ?? 0;
  const t = (x - x0) / step;
  return (r.ys[i] ?? 0) + ((r.ys[i + 1] ?? 0) - (r.ys[i] ?? 0)) * t;
}

/**
 * Shadowed flanks: for every slope that rises to the right (so it faces left, away from a
 * sun that always stands to the right), a sliver below the crest in a darker tone.
 */
export function shadowFlanks(r: Ridge, depth: number): string {
  const parts: string[] = [];
  let run: number[] = [];
  const flush = (): void => {
    if (run.length < 2) {
      run = [];
      return;
    }
    const top = run.map((i) => `${(r.xs[i] ?? 0).toFixed(1)} ${(r.ys[i] ?? 0).toFixed(1)}`);
    const firstI = run[0] ?? 0;
    const lastI = run[run.length - 1] ?? 0;
    const rise = (r.ys[firstI] ?? 0) - (r.ys[lastI] ?? 0);
    const d = Math.min(depth, rise * 1.4 + depth * 0.2);
    const bottom = [...run].reverse().map((i, k, arr) => {
      const t = arr.length > 1 ? k / (arr.length - 1) : 0;
      // Deepest under the crest, tapering to nothing in the valley.
      const fall = d * (1 - t) ** 0.8;
      return `${((r.xs[i] ?? 0) + fall * 0.35).toFixed(1)} ${((r.ys[i] ?? 0) + fall).toFixed(1)}`;
    });
    parts.push(`M${top.join(' L')} L${bottom.join(' L')} Z`);
    run = [];
  };
  for (let i = 1; i < r.xs.length; i++) {
    const rising = (r.ys[i] ?? 0) < (r.ys[i - 1] ?? 0) - 0.05;
    if (rising) {
      if (run.length === 0) run.push(i - 1);
      run.push(i);
    } else flush();
  }
  flush();
  return parts.join(' ');
}

/** Snow above `line`: the ridge clipped from the top, with a ragged lower edge. */
export function snowCap(r: Ridge, line: number, unit: number, seed: number): string {
  const rng = createRng(seed);
  const parts: string[] = [];
  let run: number[] = [];
  const flush = (): void => {
    if (run.length >= 2) {
      const top = run.map((i) => `${(r.xs[i] ?? 0).toFixed(1)} ${(r.ys[i] ?? 0).toFixed(1)}`);
      const bottom = [...run].reverse().map((i) => {
        const y = Math.max(r.ys[i] ?? 0, line + (rng.next() - 0.3) * 6 * unit);
        return `${(r.xs[i] ?? 0).toFixed(1)} ${y.toFixed(1)}`;
      });
      parts.push(`M${top.join(' L')} L${bottom.join(' L')} Z`);
    }
    run = [];
  };
  r.ys.forEach((y, i) => {
    if (y < line) run.push(i);
    else flush();
  });
  flush();
  return parts.join(' ');
}
