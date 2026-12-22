import { estimateSeconds, estimateWinRate } from '../analysis';
import { carefulWinRate } from '../players';
import { prepareLevel, REVEAL_MODES, type LevelAnalysis, type LevelDefinition } from '../level';
import { createRng } from '../rng';
import { findMinimumPeak, solveLevel } from '../solver';

export interface AnalysisOptions {
  readonly playouts: number;
  readonly nodeBudget: number;
  readonly seed: number;
}

export function measureWinRate(
  definition: LevelDefinition,
  playouts: number,
  seed: number,
): LevelAnalysis['heuristicWinRate'] {
  const level = prepareLevel(definition);
  return {
    classic: estimateWinRate(level, 'classic', playouts, createRng(seed)),
    orderedReveal: estimateWinRate(level, 'orderedReveal', playouts, createRng(seed + 1)),
  };
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Solver verdict plus difficulty hints. Returns null unless the solver finds a win in
 * every reveal mode: an unproven level must not ship.
 */
export function analyzeLevel(
  definition: LevelDefinition,
  options: AnalysisOptions,
): LevelAnalysis | null {
  const level = prepareLevel(definition);
  for (const mode of REVEAL_MODES) {
    if (solveLevel(level, { mode, nodeBudget: options.nodeBudget }).status !== 'solved') {
      return null;
    }
  }
  const best = findMinimumPeak(level, 'classic', undefined, options.nodeBudget);
  const winRate = measureWinRate(definition, options.playouts, options.seed);
  const careful = carefulWinRate(level, options.playouts, options.seed);
  return {
    moves: best.moves.length,
    peakBasket: best.peak,
    heuristicWinRate: {
      classic: round2(winRate.classic),
      orderedReveal: round2(winRate.orderedReveal),
    },
    carefulWinRate: round2(careful),
    estimatedSeconds: estimateSeconds(best.moves.length, careful),
    verifiedModes: [...REVEAL_MODES],
  };
}
