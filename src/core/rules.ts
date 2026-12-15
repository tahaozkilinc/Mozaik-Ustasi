import { TRIPLE_SIZE } from './constants';
import type { RevealMode } from './level';
import { isColorOpen, revealWindow, type RevealPlan } from './reveal';

export interface Resolution {
  readonly color: number;
  readonly segment: number;
}

type MutableCounts = { [index: number]: number; readonly length: number };

function canResolve(
  plan: RevealPlan,
  mode: RevealMode,
  counts: MutableCounts,
  painted: MutableCounts,
  color: number,
): boolean {
  if ((counts[color] ?? 0) < TRIPLE_SIZE) return false;
  if (mode === 'classic') return (painted[color] ?? 0) < (plan.segmentsByColor[color]?.length ?? 0);
  return isColorOpen(plan, painted, color);
}

function pickResolvable(
  plan: RevealPlan,
  mode: RevealMode,
  counts: MutableCounts,
  painted: MutableCounts,
  preferred: number,
): number {
  if (preferred >= 0 && canResolve(plan, mode, counts, painted, preferred)) return preferred;
  if (mode === 'orderedReveal') {
    for (const segmentIndex of revealWindow(plan, painted)) {
      const color = plan.segments[segmentIndex]?.color ?? -1;
      if (color >= 0 && canResolve(plan, mode, counts, painted, color)) return color;
    }
    return -1;
  }
  for (let color = 0; color < plan.colorCount; color++) {
    if (canResolve(plan, mode, counts, painted, color)) return color;
  }
  return -1;
}

/**
 * Turns every resolvable triple in the basket into a painted segment, cascading in
 * orderedReveal because painting one segment can open the colour of a waiting triple.
 * Mutates `counts` and `painted`; the solver relies on that to avoid allocations.
 */
export function resolveTriplesInPlace(
  plan: RevealPlan,
  mode: RevealMode,
  counts: MutableCounts,
  painted: MutableCounts,
  preferred = -1,
): Resolution[] {
  const resolutions: Resolution[] = [];
  for (;;) {
    const color = pickResolvable(plan, mode, counts, painted, preferred);
    if (color < 0) return resolutions;
    const segment = plan.segmentsByColor[color]?.[painted[color] ?? 0] ?? -1;
    counts[color] = (counts[color] ?? 0) - TRIPLE_SIZE;
    painted[color] = (painted[color] ?? 0) + 1;
    resolutions.push({ color, segment });
  }
}

/** The basket is lost when it is full after all triples have been resolved. */
export function isBasketOverflowing(occupancy: number, capacity: number): boolean {
  return occupancy >= capacity;
}
