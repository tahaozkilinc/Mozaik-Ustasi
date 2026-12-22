/**
 * Plays every level with two simulated players and prints how often each wins:
 *
 *   casual   the generator's old model: grabs triples, likes pairs, never plans
 *   careful  sees what the screen shows, avoids fatal taps and slips one tap in twenty
 *            (src/core/players.ts); the difficulty wave is set against this one
 *
 *   npx tsx tools/playtest.ts            all levels
 *   npx tsx tools/playtest.ts 1 40       levels 1..40
 */
import { estimateWinRate } from '../src/core/analysis';
import { prepareLevel } from '../src/core/level';
import { carefulWinRate } from '../src/core/players';
import { createRng } from '../src/core/rng';
import { readLevels } from './levelFiles';

const PLAYOUTS = 300;

const [from = 1, to = Number.MAX_SAFE_INTEGER] = process.argv.slice(2).map(Number);
const levels = readLevels().filter((level) => level.number >= from && level.number <= to);
const totals = new Map<string, { careful: number; casual: number; count: number }>();

console.log('level  tier    style      careful  casual');
for (const level of levels) {
  const prepared = prepareLevel(level);
  const careful = carefulWinRate(prepared, PLAYOUTS, level.number * 31);
  const casual = estimateWinRate(prepared, 'classic', PLAYOUTS, createRng(level.number * 17));
  const total = totals.get(level.difficulty) ?? { careful: 0, casual: 0, count: 0 };
  totals.set(level.difficulty, {
    careful: total.careful + careful,
    casual: total.casual + casual,
    count: total.count + 1,
  });
  console.log(
    `${String(level.number).padStart(5)}  ${level.difficulty.padEnd(7)} ${level.style.padEnd(10)}` +
      ` ${careful.toFixed(2).padStart(7)}  ${casual.toFixed(2).padStart(6)}`,
  );
}
console.log('\nmean per tier');
for (const [tier, total] of totals) {
  console.log(
    `${tier.padEnd(7)} careful ${(total.careful / total.count).toFixed(2)}` +
      `  casual ${(total.casual / total.count).toFixed(2)}  (${total.count} levels)`,
  );
}
