import { describe, expect, it } from 'vitest';
import { createGame, tapStack } from '../core/game';
import { countTilesByColor, prepareLevel, REVEAL_MODES, validateLevel } from '../core/level';
import { solveLevel } from '../core/solver';
import { LEVELS } from './index';

/** Easy levels are capped at 48 tiles by the plan; that lands them at 30-45 seconds. */
const SHORT_LEVEL_SECONDS = 45;
const SHORT_LEVEL_WINDOW = 6;
/** From here on a careful player must hold three loose tiles at some point on non-easy levels. */
const PRESSURE_FROM_LEVEL = 9;

describe('shipped levels', () => {
  it('has 108 levels numbered in order', () => {
    expect(LEVELS).toHaveLength(108);
    LEVELS.forEach((level, index) => {
      expect(level.number).toBe(index + 1);
      expect(level.id).toBe(`level-${String(index + 1).padStart(3, '0')}`);
    });
  });

  it.each(LEVELS.map((level) => [level.id, level] as const))('%s is well formed', (_, level) => {
    expect(validateLevel(level)).toEqual([]);
    for (const count of countTilesByColor(level)) expect(count % 3).toBe(0);
    expect(level.analysis.verifiedModes).toEqual([...REVEAL_MODES]);
  });

  it.each(LEVELS.map((level) => [level.id, level] as const))(
    '%s is winnable in both reveal modes',
    (_, level) => {
      const prepared = prepareLevel(level);
      for (const mode of REVEAL_MODES) {
        const result = solveLevel(prepared, { mode, nodeBudget: 1_000_000 });
        expect(result.status, mode).toBe('solved');
        const final = result.moves.reduce(
          (state, stack) => tapStack(state, stack)?.state ?? state,
          createGame(prepared, mode),
        );
        expect(final.status, mode).toBe('won');
      }
    },
  );

  it('follows the difficulty wave: a hard level is always followed by an easy one', () => {
    LEVELS.forEach((level, index) => {
      const next = LEVELS[index + 1];
      if (level.difficulty === 'hard' && next) expect(next.difficulty).toBe('easy');
    });
    const hardIndexes = LEVELS.flatMap((l, i) => (l.difficulty === 'hard' ? [i] : []));
    for (let i = 1; i < hardIndexes.length; i++) {
      const normalsBetween = (hardIndexes[i] ?? 0) - (hardIndexes[i - 1] ?? 0) - 2;
      expect(normalsBetween).toBeGreaterThanOrEqual(2);
      expect(normalsBetween).toBeLessThanOrEqual(3);
    }
  });

  it('puts the basket under pressure after the opening levels', () => {
    const relaxed = LEVELS.filter(
      (l) =>
        l.number >= PRESSURE_FROM_LEVEL && l.difficulty !== 'easy' && l.analysis.peakBasket < 4,
    ).map((l) => l.id);
    expect(relaxed).toEqual([]);
  });

  it('keeps short levels coming, late game included', () => {
    for (let start = 0; start + SHORT_LEVEL_WINDOW <= LEVELS.length; start++) {
      const window = LEVELS.slice(start, start + SHORT_LEVEL_WINDOW);
      const shortOnes = window.filter((l) => l.analysis.estimatedSeconds < SHORT_LEVEL_SECONDS);
      expect(shortOnes.length, `levels ${start + 1}-${start + SHORT_LEVEL_WINDOW}`).toBeGreaterThan(
        0,
      );
    }
  });
});
