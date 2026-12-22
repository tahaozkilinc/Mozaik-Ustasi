import { CompactGame } from './compact';
import { BASKET_CAPACITY, TRIPLE_SIZE } from './constants';
import { isVeiled, type PreparedLevel } from './level';
import { createRng, type Rng } from './rng';

/**
 * A player who pays attention: sees what the screen shows (the top tile and three below
 * it, only the top tile on veiled levels, never the colour of a mystery tile), never makes
 * a fatal tap when another exists, digs for a cracked tile before it breaks, prefers tiles
 * that uncover a colour already being collected, and still slips one tap in twenty. Its
 * first-try win rate is the stand-in for a real person, and the generator tunes the
 * difficulty wave against it.
 */
const VISIBLE_BELOW = 3;
const SLIP = 0.05;
/** A cracked tile this close to breaking (taps to spare after digging) makes its stack urgent. */
const URGENT_SLACK = 2;

function visibleBelow(game: CompactGame, stack: number, veiled: boolean): number[] {
  if (veiled) return [];
  const tiles = game.level.initialStacks[stack] ?? [];
  const marks = game.level.initialMarks[stack] ?? [];
  const height = game.heights[stack] ?? 0;
  const seen: number[] = [];
  for (let i = height - 2; i >= Math.max(0, height - 1 - VISIBLE_BELOW); i--) {
    seen.push(marks[i]?.mystery ? -1 : (tiles[i] ?? -1));
  }
  return seen;
}

/** Plays the tap on the compact board to see whether it ends or dooms the game. */
function isFatal(game: CompactGame, stack: number): boolean {
  const move = game.tap(stack);
  const fatal = !game.won && game.doomed;
  game.undo(move);
  return fatal;
}

function scoreTap(game: CompactGame, stack: number, veiled: boolean): number {
  const color = game.topColor(stack);
  const inBasket = game.counts[color] ?? 0;
  const completes = inBasket === TRIPLE_SIZE - 1 && game.isOpen(color);
  if (isFatal(game, stack)) return -1000;
  let score = 0;
  if (game.hasCracks) {
    const slack = game.slack(stack);
    if (slack <= URGENT_SLACK) score += 60 - slack * 15;
  }
  if (completes) score += 100;
  else if (inBasket > 0) score += 20 + 10 * inBasket;
  else score -= 6 * game.occupancy;
  const next = visibleBelow(game, stack, veiled)[0];
  if (next !== undefined && next >= 0) {
    const nextCount = (game.counts[next] ?? 0) + (next === color && !completes ? 1 : 0);
    if (nextCount === TRIPLE_SIZE - 1) score += 25;
    else if (nextCount > 0) score += 8;
  }
  // A colour is cheap to finish when enough of it shows on the board right now.
  let tops = 0;
  for (let s = 0; s < game.heights.length; s++) {
    if (s !== stack && game.topColor(s) === color) tops++;
  }
  const finishable = inBasket + 1 + tops >= TRIPLE_SIZE;
  if (!completes && finishable) score += 12;
  if (!completes && !finishable && game.occupancy >= game.capacity - 2) score -= 30;
  return score;
}

function carefulTap(game: CompactGame, rng: Rng, veiled: boolean): number {
  let best = -1;
  let bestScore = -Infinity;
  const safe: number[] = [];
  for (let stack = 0; stack < game.heights.length; stack++) {
    if (!game.canTake(stack)) continue;
    const score = scoreTap(game, stack, veiled) + rng.next();
    if (score > -500) safe.push(stack);
    if (score > bestScore) {
      bestScore = score;
      best = stack;
    }
  }
  if (safe.length > 1 && rng.next() < SLIP) {
    return safe[Math.floor(rng.next() * safe.length)] ?? best;
  }
  return best;
}

/** Share of first tries the careful player wins in classic mode, with no boosters. */
export function carefulWinRate(
  level: PreparedLevel,
  playouts: number,
  seed: number,
  capacity: number = BASKET_CAPACITY,
): number {
  const rng = createRng(seed);
  const veiled = isVeiled(level.definition);
  let wins = 0;
  for (let i = 0; i < playouts; i++) {
    const game = new CompactGame(level, 'classic', capacity);
    while (!game.won && !game.lost) {
      const stack = carefulTap(game, rng, veiled);
      if (stack < 0) break;
      game.tap(stack);
    }
    if (game.won) wins++;
  }
  return wins / playouts;
}
