import { describe, expect, it } from 'vitest';
import { createGame, tapStack } from '../core/game';
import {
  countTilesByColor,
  isVeiled,
  prepareLevel,
  REVEAL_MODES,
  validateLevel,
  VEILED_FROM_LEVEL,
} from '../core/level';
import { artifactMosaic, ARTIFACT_OF_CITY } from '../core/artifacts';
import { cityOfLevel } from '../core/meta';
import { solveLevel } from '../core/solver';
import { LEVELS } from './index';

/** Easy levels are capped at 48 tiles by the plan; that lands them at 30-45 seconds. */
const SHORT_LEVEL_SECONDS = 45;
const SHORT_LEVEL_WINDOW = 6;
/** From here on a careful player must hold three loose tiles at some point on non-easy levels. */
const PRESSURE_FROM_LEVEL = 9;

describe('shipped levels', () => {
  it('has 180 levels numbered in order', () => {
    expect(LEVELS).toHaveLength(180);
    LEVELS.forEach((level, index) => {
      expect(level.number).toBe(index + 1);
      expect(level.id).toBe(`level-${String(index + 1).padStart(3, '0')}`);
    });
  });

  it('veils the lower tiles from Samarkand on', () => {
    expect(cityOfLevel(VEILED_FROM_LEVEL)).toEqual({ city: 'samarkand', piece: 0 });
    expect(LEVELS.filter(isVeiled).map((level) => level.number)).toEqual(
      Array.from(
        { length: LEVELS.length - VEILED_FROM_LEVEL + 1 },
        (_, i) => VEILED_FROM_LEVEL + i,
      ),
    );
  });

  it('ends every city with a museum piece', () => {
    const museum = LEVELS.filter((level) => level.style === 'museum');
    expect(museum.map((level) => level.number)).toEqual(
      Array.from({ length: LEVELS.length / 12 }, (_, i) => (i + 1) * 12),
    );
    for (const level of museum) {
      const city = cityOfLevel(level.number)?.city;
      expect(city && ARTIFACT_OF_CITY[city], level.id).toBe(level.artifact);
      expect(level.mosaic, level.id).toEqual(artifactMosaic(level.artifact!).rows);
    }
  });

  it('makes the veiled cities the hardest stretch for a casual player', () => {
    const meanWinRate = (from: number, to: number, tier: string): number => {
      const rates = LEVELS.filter(
        (level) => level.number >= from && level.number <= to && level.difficulty === tier,
      ).map((level) => level.analysis.heuristicWinRate.classic);
      return rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
    };
    expect(meanWinRate(VEILED_FROM_LEVEL, LEVELS.length, 'normal')).toBeLessThan(
      meanWinRate(61, VEILED_FROM_LEVEL - 1, 'normal'),
    );
    for (const level of LEVELS.filter((l) => isVeiled(l) && l.difficulty === 'hard')) {
      expect(level.analysis.heuristicWinRate.classic, level.id).toBeLessThanOrEqual(0.08);
    }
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
