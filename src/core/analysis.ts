import { CompactGame } from './compact';
import { BASKET_CAPACITY, TRIPLE_SIZE } from './constants';
import type { PreparedLevel, RevealMode } from './level';
import type { Rng } from './rng';

/**
 * A casual player model: grabs triples when it sees them, likes pairing colours,
 * avoids an obviously fatal tap, but does not plan ahead. Its win rate is the
 * difficulty signal the generator tunes against.
 */
const WEIGHT_COMPLETES = 10;
const WEIGHT_PAIRS = 3;
const WEIGHT_NEW = 1;
const WEIGHT_OPEN_BONUS = 3;
const WEIGHT_FATAL = 0.04;
const WEIGHT_BLOCKED = 0.2;

function pickTap(game: CompactGame, rng: Rng): number {
  const stacks: number[] = [];
  const weights: number[] = [];
  let total = 0;
  for (let stack = 0; stack < game.heights.length; stack++) {
    const color = game.topColor(stack);
    if (color < 0 || !game.canTake(stack)) continue;
    const inBasket = game.counts[color] ?? 0;
    const open = game.isOpen(color);
    let weight: number;
    if (inBasket === TRIPLE_SIZE - 1) weight = open ? WEIGHT_COMPLETES : WEIGHT_BLOCKED;
    else weight = inBasket > 0 ? WEIGHT_PAIRS : WEIGHT_NEW;
    if (open && game.mode === 'orderedReveal') weight *= WEIGHT_OPEN_BONUS;
    const completes = inBasket === TRIPLE_SIZE - 1 && open;
    if (!completes && game.occupancy + 1 >= game.capacity) weight *= WEIGHT_FATAL;
    stacks.push(stack);
    weights.push(weight);
    total += weight;
  }
  let roll = rng.next() * total;
  for (let i = 0; i < stacks.length; i++) {
    roll -= weights[i] ?? 0;
    if (roll <= 0) return stacks[i] ?? -1;
  }
  return stacks[stacks.length - 1] ?? -1;
}

export function estimateWinRate(
  level: PreparedLevel,
  mode: RevealMode,
  playouts: number,
  rng: Rng,
  capacity: number = BASKET_CAPACITY,
): number {
  let wins = 0;
  for (let i = 0; i < playouts; i++) {
    const game = new CompactGame(level, mode, capacity);
    while (!game.won && !game.lost) {
      const stack = pickTap(game, rng);
      if (stack < 0) break;
      game.tap(stack);
    }
    if (game.won) wins++;
  }
  return wins / playouts;
}

const SECONDS_PER_TAP = 0.55;
const MAX_THINKING_SECONDS_PER_TAP = 0.6;

/** Rough play time: tapping speed plus extra thinking on levels that are often lost. */
export function estimateSeconds(moves: number, winRate: number): number {
  const thinking = MAX_THINKING_SECONDS_PER_TAP * (1 - winRate);
  return Math.round(moves * (SECONDS_PER_TAP + thinking));
}
