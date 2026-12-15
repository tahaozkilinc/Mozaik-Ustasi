/**
 * Prints a winning tap order for one level, e.g.
 *   npm run levels:solve -- level-012 orderedReveal
 */
import { prepareLevel, REVEAL_MODES, type RevealMode } from '../src/core/level';
import { findMinimumPeak } from '../src/core/solver';
import { readLevels } from './levelFiles';

const [id, modeArg = 'classic'] = process.argv.slice(2);
const mode = modeArg as RevealMode;
if (!id || !REVEAL_MODES.includes(mode)) {
  console.error(`usage: levels:solve -- <level-id> [${REVEAL_MODES.join('|')}]`);
  process.exit(2);
}
const level = readLevels().find((l) => l.id === id);
if (!level) {
  console.error(`unknown level ${id}`);
  process.exit(2);
}
const prepared = prepareLevel(level);
const result = findMinimumPeak(prepared, mode);
console.log(`${id} [${mode}] ${result.status}, peak ${result.peak}, ${result.nodesVisited} nodes`);
console.log(`taps (stack indexes): ${result.moves.join(' ')}`);
