/**
 * Re-checks every shipped level from scratch: schema, colour counts, and a fresh solver
 * run in each reveal mode whose line is replayed through the real game reducer.
 */
import { createGame, tapStack } from '../src/core/game';
import { prepareLevel, REVEAL_MODES, validateLevel } from '../src/core/level';
import { solveLevel } from '../src/core/solver';
import { readLevels } from './levelFiles';
import { LEVEL_TOTAL } from './levelPlan';

const NODE_BUDGET = 1_000_000;

let failures = 0;
const fail = (message: string): void => {
  failures++;
  console.error(`FAIL ${message}`);
};

const levels = readLevels();
if (levels.length !== LEVEL_TOTAL) fail(`expected ${LEVEL_TOTAL} levels, found ${levels.length}`);

for (const level of levels) {
  const errors = validateLevel(level);
  if (errors.length > 0) {
    fail(`${level.id}: ${errors.join('; ')}`);
    continue;
  }
  const prepared = prepareLevel(level);
  const verdicts = REVEAL_MODES.map((mode) => {
    const result = solveLevel(prepared, { mode, nodeBudget: NODE_BUDGET });
    if (result.status !== 'solved') {
      fail(`${level.id} [${mode}]: ${result.status}`);
      return `${mode}=no`;
    }
    const final = result.moves.reduce(
      (state, stack) => tapStack(state, stack)?.state ?? state,
      createGame(prepared, mode),
    );
    if (final.status !== 'won') fail(`${level.id} [${mode}]: solver line does not win in game`);
    return `${mode}=${result.moves.length} taps/${result.nodesVisited} nodes`;
  });
  console.log(`ok ${level.id} ${verdicts.join(' ')}`);
}

if (failures > 0) {
  console.error(`${failures} problem(s) found`);
  process.exit(1);
}
console.log(`all ${levels.length} levels verified in ${REVEAL_MODES.length} modes`);
