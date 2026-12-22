/**
 * Generates the shipped levels. A level is written only after the solver has found a
 * win in every reveal mode. Candidates must first make perfect play use the basket slots
 * the plan asks for (a board a careful player can clear with two loose tiles at most is
 * not a puzzle), then the careful player's win rate decides how close they are to the band.
 *
 *   npm run levels:generate            all levels
 *   npm run levels:generate -- 7 12    only levels 7 and 12
 */
import { analyzeLevel } from '../src/core/generation/analyze';
import { generateCandidate } from '../src/core/generation/generateLevel';
import { prepareLevel } from '../src/core/level';
import { carefulWinRate } from '../src/core/players';
import { solveLevel } from '../src/core/solver';
import type { LevelDefinition } from '../src/core/level';
import { writeLevel } from './levelFiles';
import { LEVEL_TOTAL, planLevel } from './levelPlan';

const CANDIDATES_PER_LEVEL = 400;
const GOOD_ENOUGH = 3;
/** Long levels sink the casual model below any band; past this many pressured boards, stop. */
const PRESSURED_ENOUGH = 10;
/**
 * ...unless none of them comes near the band (special tiles can shift a board's feel a
 * lot from one seed to the next): then keep looking, up to this many.
 */
const PRESSURED_MAX = 30;
const NEAR_BAND = 0.04;
const PEAK_PROBE_BUDGET = 400_000;
/** Candidates probed after the fact when none was close enough to the band to be probed. */
const LATE_PROBES = 60;
const QUICK_PLAYOUTS = 160;
const FINAL_PLAYOUTS = 600;
const NODE_BUDGET = 400_000;
const SEED_STRIDE = 7919;

function distanceToBand(value: number, [low, high]: readonly [number, number]): number {
  if (value < low) return low - value;
  if (value > high) return value - high;
  return 0;
}

/**
 * How many slots short of the plan's peak a candidate is: 0 when the solver proves perfect
 * play needs them all, a half when it ran out of budget before it could tell.
 */
function peakShortfall(candidate: LevelDefinition, minPeak: number): number {
  if (minPeak <= 3) return 0;
  const easier = solveLevel(prepareLevel(candidate), {
    mode: 'classic',
    peakLimit: minPeak - 1,
    nodeBudget: PEAK_PROBE_BUDGET,
  });
  if (easier.status === 'solved') return minPeak - easier.peak;
  return easier.status === 'unsolvable' ? 0 : 0.5;
}

interface Scored {
  readonly candidate: LevelDefinition;
  readonly shortfall: number;
  readonly distance: number;
  readonly seed: number;
}

function generate(number: number): LevelDefinition {
  const { plan, winRateBand, minPeak } = planLevel(number);
  const scored: Scored[] = [];
  for (let attempt = 0; attempt < CANDIDATES_PER_LEVEL; attempt++) {
    const seed = number * SEED_STRIDE + attempt;
    let candidate: LevelDefinition;
    try {
      candidate = generateCandidate(plan, seed);
    } catch {
      continue;
    }
    const winRate = carefulWinRate(prepareLevel(candidate), QUICK_PLAYOUTS, seed);
    const distance = distanceToBand(winRate, winRateBand);
    // The solver probe is the slow part; candidates far outside the band skip it.
    const shortfall = distance > 0.15 ? minPeak : peakShortfall(candidate, minPeak);
    scored.push({ candidate, shortfall, distance, seed });
    const pressured = scored.filter((s) => s.shortfall === 0);
    if (pressured.filter((s) => s.distance === 0).length >= GOOD_ENOUGH) break;
    if (pressured.length >= PRESSURED_MAX) break;
    if (pressured.length >= PRESSURED_ENOUGH && pressured.some((s) => s.distance <= NEAR_BAND)) {
      break;
    }
  }
  // No board passed the probe because every one was far from the band, so none was probed.
  // Probe the closest ones now: pressure in the basket matters more than the exact band.
  if (!scored.some((s) => s.shortfall === 0)) {
    const closest = [...scored].sort((a, b) => a.distance - b.distance).slice(0, LATE_PROBES);
    for (const entry of closest) {
      const index = scored.indexOf(entry);
      scored[index] = { ...entry, shortfall: peakShortfall(entry.candidate, minPeak) };
      if (scored.filter((s) => s.shortfall === 0).length >= GOOD_ENOUGH) break;
    }
  }
  scored.sort((a, b) => a.shortfall - b.shortfall || a.distance - b.distance);

  for (const { candidate, seed } of scored) {
    const analysis = analyzeLevel(candidate, {
      playouts: FINAL_PLAYOUTS,
      nodeBudget: NODE_BUDGET,
      seed,
    });
    if (analysis) return { ...candidate, analysis };
    console.warn(`  ${plan.id}: seed ${seed} not proven solvable, trying next candidate`);
  }
  throw new Error(`${plan.id}: no candidate was proven solvable`);
}

const requested = process.argv.slice(2).map(Number).filter(Number.isInteger);
const numbers =
  requested.length > 0 ? requested : Array.from({ length: LEVEL_TOTAL }, (_, i) => i + 1);

console.log('level     tier    style     tiles stacks peak careful casual secs');
for (const number of numbers) {
  const level = generate(number);
  writeLevel(level);
  const a = level.analysis;
  console.log(
    [
      level.id.padEnd(6),
      level.difficulty.padEnd(7),
      level.style.padEnd(9),
      String(a.moves).padStart(5),
      String(level.board.stacks.length).padStart(6),
      String(a.peakBasket).padStart(4),
      a.carefulWinRate.toFixed(2).padStart(7),
      a.heuristicWinRate.classic.toFixed(2).padStart(6),
      String(a.estimatedSeconds).padStart(5),
    ].join(' '),
  );
}
