import { CompactGame, type CompactMove } from './compact';
import { BASKET_CAPACITY, TRIPLE_SIZE } from './constants';
import type { PreparedLevel, RevealMode } from './level';

export type SolveStatus = 'solved' | 'unsolvable' | 'budgetExceeded';

export interface SolveOptions {
  readonly mode: RevealMode;
  readonly capacity?: number;
  /** Reject any line where the basket ever holds more tiles than this. */
  readonly peakLimit?: number;
  readonly nodeBudget?: number;
}

export interface SolveResult {
  readonly status: SolveStatus;
  /** Stack indexes to tap, in order. Empty unless solved. */
  readonly moves: number[];
  readonly peak: number;
  readonly nodesVisited: number;
}

const DEFAULT_NODE_BUDGET = 400_000;

const SCORE_COMPLETES_TRIPLE = 1000;
const SCORE_PAIRS_UP = 400;
const SCORE_OPEN_COLOR = 150;
const SCORE_STARTS_COLOR = 100;
const SCORE_BLOCKED_TRIPLE = -1000;
/** Digging towards a cracked tile that is about to break comes before anything else. */
const SCORE_URGENT_CRACK = 3000;
const URGENT_SLACK = 2;

/** Promising taps first: the search usually finds a line without backtracking much. */
function orderedCandidates(game: CompactGame): number[] {
  const scored: { stack: number; score: number }[] = [];
  for (let stack = 0; stack < game.heights.length; stack++) {
    const color = game.topColor(stack);
    if (color < 0 || !game.canTake(stack)) continue;
    const inBasket = game.counts[color] ?? 0;
    const open = game.isOpen(color);
    let score = game.heights[stack] ?? 0;
    if (inBasket === TRIPLE_SIZE - 1) score += open ? SCORE_COMPLETES_TRIPLE : SCORE_BLOCKED_TRIPLE;
    else if (inBasket > 0) score += SCORE_PAIRS_UP;
    else score += SCORE_STARTS_COLOR;
    if (open && game.mode === 'orderedReveal') score += SCORE_OPEN_COLOR;
    if (game.hasCracks) {
      const slack = game.slack(stack);
      if (slack <= URGENT_SLACK) score += SCORE_URGENT_CRACK - slack * 100;
    }
    scored.push({ stack, score });
  }
  scored.sort((a, b) => b.score - a.score || a.stack - b.stack);
  return scored.map((entry) => entry.stack);
}

export function solveLevel(level: PreparedLevel, options: SolveOptions): SolveResult {
  const capacity = options.capacity ?? BASKET_CAPACITY;
  const peakLimit = options.peakLimit ?? capacity;
  const budget = options.nodeBudget ?? DEFAULT_NODE_BUDGET;
  const game = new CompactGame(level, options.mode, capacity);
  const deadStates = new Set<string>();
  const path: CompactMove[] = [];
  let nodes = 0;
  let exhaustedBudget = false;

  // Moves only remove tiles, so the graph is acyclic and a revisited state is a known dead end.
  const search = (): boolean => {
    if (game.won) return true;
    if (nodes >= budget) {
      exhaustedBudget = true;
      return false;
    }
    nodes++;
    const key = game.key();
    if (deadStates.has(key)) return false;

    for (const stack of orderedCandidates(game)) {
      const move = game.tap(stack);
      if (move.landing <= peakLimit && (game.won || !game.doomed)) {
        path.push(move);
        if (search()) return true;
        path.pop();
      }
      game.undo(move);
      if (exhaustedBudget) return false;
    }
    deadStates.add(key);
    return false;
  };

  const solved = search();
  if (solved) {
    return {
      status: 'solved',
      moves: path.map((move) => move.stack),
      peak: path.reduce((max, move) => Math.max(max, move.landing), 0),
      nodesVisited: nodes,
    };
  }
  return {
    status: exhaustedBudget ? 'budgetExceeded' : 'unsolvable',
    moves: [],
    peak: 0,
    nodesVisited: nodes,
  };
}

/**
 * Tightest basket the solver can keep to. A budget miss on a tighter limit is treated as
 * "not shown possible", so the result is an upper bound: good enough for a difficulty hint.
 */
export function findMinimumPeak(
  level: PreparedLevel,
  mode: RevealMode,
  capacity: number = BASKET_CAPACITY,
  nodeBudget = DEFAULT_NODE_BUDGET,
): SolveResult {
  let best: SolveResult | null = null;
  for (let limit = capacity; limit >= TRIPLE_SIZE; limit--) {
    const result = solveLevel(level, { mode, capacity, peakLimit: limit, nodeBudget });
    if (result.status !== 'solved') break;
    best = result;
    limit = Math.min(limit, result.peak);
  }
  return best ?? solveLevel(level, { mode, capacity, nodeBudget });
}
