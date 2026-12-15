import { TRIPLE_SIZE } from '../constants';
import { revealWindow, type RevealPlan } from '../reveal';
import { isBasketOverflowing, resolveTriplesInPlace } from '../rules';
import type { Rng } from '../rng';

export interface SequenceProfile {
  /** Chance of taking a colour the mosaic is not asking for yet, when that is still safe. */
  readonly decoyRate: number;
}

export interface SequenceStart {
  readonly basketCounts: readonly number[];
  readonly painted: readonly number[];
  /** Tiles per colour that still have to be placed in the sequence. */
  readonly remaining: readonly number[];
  readonly capacity: number;
}

interface Simulation {
  counts: number[];
  painted: number[];
  occupancy: number;
}

function windowColors(plan: RevealPlan, painted: readonly number[]): number[] {
  return revealWindow(plan, painted).map((segment) => plan.segments[segment]?.color ?? -1);
}

/**
 * The line can still be finished if some open colour can be completed without the
 * basket overflowing on the way. Waiting triples are never allowed here.
 */
function canStillFinish(plan: RevealPlan, sim: Simulation, capacity: number): boolean {
  if (sim.counts.some((count) => count >= TRIPLE_SIZE)) return false;
  const open = windowColors(plan, sim.painted);
  if (open.length === 0) return true;
  return open.some((color) => sim.occupancy + (TRIPLE_SIZE - (sim.counts[color] ?? 0)) <= capacity);
}

function simulate(plan: RevealPlan, sim: Simulation, color: number): Simulation {
  const counts = [...sim.counts];
  const painted = [...sim.painted];
  counts[color] = (counts[color] ?? 0) + 1;
  const resolutions = resolveTriplesInPlace(plan, 'orderedReveal', counts, painted, color);
  return { counts, painted, occupancy: sim.occupancy + 1 - resolutions.length * TRIPLE_SIZE };
}

/**
 * Builds a tap order (as colours) that wins under orderedReveal rules. orderedReveal never
 * resolves earlier than classic, so the same order also wins in classic mode. Returns null
 * when the starting basket is already a dead end.
 */
export function buildPlayableSequence(
  plan: RevealPlan,
  start: SequenceStart,
  profile: SequenceProfile,
  rng: Rng,
): number[] | null {
  let sim: Simulation = {
    counts: [...start.basketCounts],
    painted: [...start.painted],
    occupancy: start.basketCounts.reduce((sum, count) => sum + count, 0),
  };
  const remaining = [...start.remaining];
  let left = remaining.reduce((sum, count) => sum + count, 0);
  if (left > 0 && !canStillFinish(plan, sim, start.capacity)) return null;

  const sequence: number[] = [];
  while (left > 0) {
    const open = new Set(windowColors(plan, sim.painted));
    const safeOpen: { color: number; next: Simulation }[] = [];
    const safeDecoys: { color: number; next: Simulation }[] = [];
    remaining.forEach((count, color) => {
      if (count <= 0) return;
      const next = simulate(plan, sim, color);
      if (isBasketOverflowing(next.occupancy, start.capacity)) return;
      if (!canStillFinish(plan, next, start.capacity)) return;
      (open.has(color) ? safeOpen : safeDecoys).push({ color, next });
    });

    const pool =
      safeDecoys.length > 0 && (safeOpen.length === 0 || rng.chance(profile.decoyRate))
        ? safeDecoys
        : safeOpen;
    if (pool.length === 0) return null;
    const choice = rng.pick(pool);
    sequence.push(choice.color);
    remaining[choice.color] = (remaining[choice.color] ?? 0) - 1;
    left--;
    sim = choice.next;
  }
  return sequence;
}
