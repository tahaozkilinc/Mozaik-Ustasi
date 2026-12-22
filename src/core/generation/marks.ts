import type { MarkDefinition, TileMark } from '../level';
import { resolveTriplesInPlace } from '../rules';
import type { RevealPlan } from '../reveal';
import type { Rng } from '../rng';

/** How many special tiles a level asks for. */
export interface MarkPlan {
  readonly gold: number;
  readonly seals: number;
  /** Highest seal count: triples to finish before a sealed tile can be taken. */
  readonly sealMax: number;
  readonly cracks: number;
  /** Taps a cracked tile allows beyond the tap on which the winning order takes it. */
  readonly crackSlack: number;
  readonly mystery: number;
}

export const NO_MARKS: MarkPlan = {
  gold: 0,
  seals: 0,
  sealMax: 0,
  cracks: 0,
  crackSlack: 0,
  mystery: 0,
};

/** Cracked tiles start where the player can see them: the top tile or up to three below. */
const MAX_CRACK_DEPTH = 3;

interface Tap {
  readonly index: number;
  readonly stack: number;
  /** Position in the stack's topToBottom list. */
  readonly depth: number;
  /** Triples finished (under orderedReveal, the stricter mode) before this tap. */
  readonly triplesBefore: number;
}

export function hasMarks(plan: MarkPlan): boolean {
  return plan.gold + plan.seals + plan.cracks + plan.mystery > 0;
}

/**
 * Places special tiles on a board dealt from a winning tap order, so that the same order
 * still wins: a sealed tile only where enough triples are finished before its tap, a
 * cracked tile with a deadline after its tap. `placement[i]` is the stack of tap i.
 */
export function placeMarks(
  reveal: RevealPlan,
  sequence: readonly number[],
  placement: readonly number[],
  plan: MarkPlan,
  rng: Rng,
): MarkDefinition[] {
  if (!hasMarks(plan)) return [];
  const depthSoFar = new Map<number, number>();
  const counts = Array.from({ length: reveal.colorCount }, () => 0);
  const painted = Array.from({ length: reveal.colorCount }, () => 0);
  const heights = new Map<number, number>();
  for (const stack of placement) heights.set(stack, (heights.get(stack) ?? 0) + 1);
  let finished = 0;
  const taps: Tap[] = sequence.map((color, index) => {
    const stack = placement[index] ?? 0;
    const depth = depthSoFar.get(stack) ?? 0;
    depthSoFar.set(stack, depth + 1);
    const tap = { index, stack, depth, triplesBefore: finished };
    counts[color] = (counts[color] ?? 0) + 1;
    finished += resolveTriplesInPlace(reveal, 'orderedReveal', counts, painted, color).length;
    return tap;
  });

  const marks: MarkDefinition[] = [];
  const used = new Set<number>();
  const stacksWith = new Map<TileMark, Set<number>>();
  const take = (tap: Tap, kind: TileMark, value?: number): void => {
    used.add(tap.index);
    const stacks = stacksWith.get(kind) ?? new Set<number>();
    stacks.add(tap.stack);
    stacksWith.set(kind, stacks);
    marks.push({ stack: tap.stack, depth: tap.depth, kind, ...(value ? { value } : {}) });
  };
  const free = (filter: (tap: Tap) => boolean): Tap[] =>
    shuffled(
      taps.filter((tap) => !used.has(tap.index) && filter(tap)),
      rng,
    );

  // Seals go on top tiles of tall stacks, so a sealed stack is felt from the first tap.
  const sealable = free(
    (t) => t.triplesBefore >= 1 && t.depth <= 1 && (heights.get(t.stack) ?? 0) >= 3,
  ).sort((a, b) => a.depth - b.depth);
  for (const tap of sealable) {
    if ((stacksWith.get('seal')?.size ?? 0) >= plan.seals) break;
    if (stacksWith.get('seal')?.has(tap.stack)) continue;
    const most = Math.min(tap.triplesBefore, plan.sealMax);
    const value = Math.max(1, most - (rng.chance(0.3) ? 1 : 0));
    take(tap, 'seal', value);
  }

  for (const tap of free((t) => t.depth >= 1 && t.depth <= MAX_CRACK_DEPTH)) {
    if ((stacksWith.get('crack')?.size ?? 0) >= plan.cracks) break;
    if (stacksWith.get('crack')?.has(tap.stack)) continue;
    take(tap, 'crack', tap.index + 1 + plan.crackSlack);
  }

  for (const tap of free((t) => t.depth >= 1).slice(0, plan.mystery)) take(tap, 'mystery');
  for (const tap of free(() => true).slice(0, plan.gold)) take(tap, 'gold');
  return liftGold(marks);
}

/**
 * Half the gold (rounded up) shines on top tiles from the first look, so a board that
 * promises gold shows it; the rest stays buried to be found. A buried gold tile moves up
 * its own stack to the top tile when that tile carries nothing. Uses no randomness, so it
 * can be applied again to a finished level file with the same result.
 */
export function liftGold(marks: readonly MarkDefinition[]): MarkDefinition[] {
  const result: { -readonly [K in keyof MarkDefinition]: MarkDefinition[K] }[] = marks.map(
    (mark) => ({ ...mark }),
  );
  const gold = result.filter((mark) => mark.kind === 'gold');
  const wanted = Math.ceil(gold.length / 2);
  let onTop = gold.filter((mark) => mark.depth === 0).length;
  for (const mark of gold) {
    if (onTop >= wanted) break;
    if (mark.depth === 0) continue;
    const topTaken = result.some((other) => other.stack === mark.stack && other.depth === 0);
    if (topTaken) continue;
    mark.depth = 0;
    onTop++;
  }
  return result.sort((a, b) => a.stack - b.stack || a.depth - b.depth);
}

function shuffled<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [items[i], items[j]] = [items[j] as T, items[i] as T];
  }
  return items;
}
