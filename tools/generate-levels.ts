/**
 * Generates the shipped levels. A level is written only after the solver has found a
 * win in every reveal mode; candidates are picked by how close the casual-player win
 * rate lands to the band its difficulty tier asks for.
 *
 *   npm run levels:generate            all levels
 *   npm run levels:generate -- 7 12    only levels 7 and 12
 */
import { analyzeLevel, measureWinRate } from '../src/core/generation/analyze';
import { generateCandidate } from '../src/core/generation/generateLevel';
import type { LevelDefinition } from '../src/core/level';
import { writeLevel } from './levelFiles';
import { LEVEL_TOTAL, planLevel } from './levelPlan';

const CANDIDATES_PER_LEVEL = 60;
const QUICK_PLAYOUTS = 120;
const FINAL_PLAYOUTS = 600;
const NODE_BUDGET = 400_000;
const SEED_STRIDE = 7919;

function distanceToBand(value: number, [low, high]: readonly [number, number]): number {
  if (value < low) return low - value;
  if (value > high) return value - high;
  return 0;
}

function generate(number: number): LevelDefinition {
  const { plan, winRateBand } = planLevel(number);
  const scored: { candidate: LevelDefinition; distance: number; seed: number }[] = [];
  for (let attempt = 0; attempt < CANDIDATES_PER_LEVEL; attempt++) {
    const seed = number * SEED_STRIDE + attempt;
    const candidate = generateCandidate(plan, seed);
    const winRate = measureWinRate(candidate, QUICK_PLAYOUTS, seed).classic;
    scored.push({ candidate, distance: distanceToBand(winRate, winRateBand), seed });
    if (scored.filter((s) => s.distance === 0).length >= 3) break;
  }
  scored.sort((a, b) => a.distance - b.distance);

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

console.log('level  tier    style   tiles stacks peak  win(c)  win(o)  secs');
for (const number of numbers) {
  const level = generate(number);
  writeLevel(level);
  const a = level.analysis;
  console.log(
    [
      level.id.padEnd(6),
      level.difficulty.padEnd(7),
      level.style.padEnd(7),
      String(a.moves).padStart(5),
      String(level.board.stacks.length).padStart(6),
      String(a.peakBasket).padStart(4),
      a.heuristicWinRate.classic.toFixed(2).padStart(7),
      a.heuristicWinRate.orderedReveal.toFixed(2).padStart(7),
      String(a.estimatedSeconds).padStart(5),
    ].join(' '),
  );
}
