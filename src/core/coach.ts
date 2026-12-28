import { canTake, type GameState } from './game';

/**
 * The coaching of the first two levels, worked out from the board and the basket alone so
 * it always fits what is on screen, whatever the player tapped before.
 *
 * Level 1 teaches the core loop step by step: tap a tile, it drops into the basket; collect
 * three of one colour, they clear and paint the mosaic. Level 2, and level 1 once the first
 * triple is done, only speak up when the basket is filling: that is where new players lose.
 */
export type CoachKind =
  /** Basket empty, nothing painted yet: tap this tile. */
  | 'tapFirst'
  /** One tile of a colour in the basket: take another of the same colour. */
  | 'matchSecond'
  /** Two of a colour: the third clears them. */
  | 'matchThird'
  /** The tile wanted is under this one: take the top tile first. */
  | 'dig'
  /** The basket is more than half full: finish a colour that is already in it. */
  | 'basketWarn'
  /** One free slot left. */
  | 'lastSlot';

export interface CoachStep {
  readonly kind: CoachKind;
  /** The stack to point at, or -1 when no single tap is the clear answer. */
  readonly stack: number;
}

/** Levels that are coached. */
export const COACHED_LEVELS = 2;

function topColor(state: GameState, stack: number): number | undefined {
  return state.stacks[stack]?.at(-1)?.color;
}

/** Tiles of each colour waiting in the basket. */
function basketCounts(state: GameState): Map<number, number> {
  const counts = new Map<number, number>();
  for (const entry of state.basket) {
    counts.set(entry.tile.color, (counts.get(entry.tile.color) ?? 0) + 1);
  }
  return counts;
}

/** The first stack whose playable tile has this colour, or -1. */
function stackWithTop(state: GameState, color: number): number {
  return state.stacks.findIndex(
    (_, index) => canTake(state, index) && topColor(state, index) === color,
  );
}

/** A stack whose top can be taken and whose next tile down has this colour, or -1. */
function stackHiding(state: GameState, color: number): number {
  return state.stacks.findIndex(
    (stack, index) => canTake(state, index) && stack.length >= 2 && stack.at(-2)?.color === color,
  );
}

/**
 * The colour to finish: the one with most tiles in the basket that can be reached now,
 * on top of a stack first, else just under one.
 */
function bestToFinish(
  state: GameState,
): { color: number; count: number; stack: number; dig: boolean } | null {
  const ranked = [...basketCounts(state)].sort((a, b) => b[1] - a[1]);
  for (const [color, count] of ranked) {
    const stack = stackWithTop(state, color);
    if (stack >= 0) return { color, count, stack, dig: false };
  }
  for (const [color, count] of ranked) {
    const stack = stackHiding(state, color);
    if (stack >= 0) return { color, count, stack, dig: true };
  }
  return null;
}

/** The colour showing on most stack tops: three of it can be collected right away. */
function bestOpening(state: GameState): number {
  const tops = new Map<number, number[]>();
  state.stacks.forEach((_, index) => {
    const color = topColor(state, index);
    if (color === undefined || !canTake(state, index)) return;
    tops.set(color, [...(tops.get(color) ?? []), index]);
  });
  let best = -1;
  let most = 0;
  for (const stacks of tops.values()) {
    if (stacks.length > most) {
      most = stacks.length;
      best = stacks[0] ?? -1;
    }
  }
  return best;
}

/**
 * What to say now. `taught` is true once the first triple of level 1 is done (and always
 * in level 2): from then on the coach only warns about a filling basket.
 */
export function coachStep(state: GameState, taught: boolean): CoachStep | null {
  if (state.status !== 'playing') return null;
  const used = state.basket.length;
  const free = state.capacity - used;

  if (!taught) {
    if (used === 0) {
      const stack = bestOpening(state);
      return stack >= 0 ? { kind: 'tapFirst', stack } : null;
    }
    const target = bestToFinish(state);
    if (!target) return free <= 1 ? { kind: 'lastSlot', stack: -1 } : null;
    // Taking a tile that does not match is only safe while the basket has room for it.
    if (target.dig)
      return free > 2 ? { kind: 'dig', stack: target.stack } : { kind: 'lastSlot', stack: -1 };
    return { kind: target.count >= 2 ? 'matchThird' : 'matchSecond', stack: target.stack };
  }

  if (free > 2) return null;
  const target = bestToFinish(state);
  // Point only at a tile that goes onto a colour in the basket, and in the last slot only
  // at one that completes a triple.
  const safe = target && !target.dig && (target.count >= 2 || free > 1);
  const stack = safe ? target.stack : -1;
  if (free <= 1) return { kind: 'lastSlot', stack };
  return { kind: 'basketWarn', stack };
}
