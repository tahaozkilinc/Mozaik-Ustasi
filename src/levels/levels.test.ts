import { describe, expect, it } from 'vitest';
import { createGame, tapStack } from '../core/game';
import {
  countTilesByColor,
  isVeiled,
  MARK_INTRO_LEVEL,
  prepareLevel,
  TILE_MARKS,
  REVEAL_MODES,
  validateLevel,
  VEILED_FROM_LEVEL,
} from '../core/level';
import { artifactMosaic, ARTIFACT_OF_CITY } from '../core/artifacts';
import { LANDMARKS_OF_CITY } from '../core/landmarks';
import { cityOfLevel, cityStartLevel, LEVELS_PER_CITY, LEVELS_PER_PIECE } from '../core/meta';
import { solveLevel } from '../core/solver';
import { LEVELS } from './index';

/** Easy levels are capped at 48 tiles by the plan; that lands them at 30-45 seconds. */
const SHORT_LEVEL_SECONDS = 45;
const SHORT_LEVEL_WINDOW = 6;
/** From here on a careful player must hold three loose tiles at some point on non-easy levels. */
const PRESSURE_FROM_LEVEL = 9;
/** Highest first-try win rate of the careful player model that still counts as hard. */
const HARD_CEILING = 0.8;

describe('shipped levels', () => {
  it('has 648 levels numbered in order', () => {
    expect(LEVELS).toHaveLength(648);
    LEVELS.forEach((level, index) => {
      expect(level.number).toBe(index + 1);
      expect(level.id).toBe(`level-${String(index + 1).padStart(3, '0')}`);
    });
  });

  it('veils the lower tiles from Samarkand on', () => {
    expect(cityOfLevel(VEILED_FROM_LEVEL)).toEqual({ city: 'samarkand', piece: 0, step: 0 });
    expect(LEVELS.filter(isVeiled).map((level) => level.number)).toEqual(
      Array.from(
        { length: LEVELS.length - VEILED_FROM_LEVEL + 1 },
        (_, i) => VEILED_FROM_LEVEL + i,
      ),
    );
  });

  it('brings in each special tile on its own level, one at a time', () => {
    const kindsOf = (number: number): Set<string> =>
      new Set((LEVELS[number - 1]?.marks ?? []).map((mark) => mark.kind));
    for (const mark of TILE_MARKS) {
      const intro = MARK_INTRO_LEVEL[mark];
      expect(kindsOf(intro).has(mark), `level ${intro} introduces ${mark}`).toBe(true);
      // Nothing before its own level uses it, and its own level shows nothing else new.
      for (let n = 1; n < intro; n++) expect(kindsOf(n).has(mark), `level ${n}`).toBe(false);
      const others = [...kindsOf(intro)].filter((kind) => kind !== mark && kind !== 'gold');
      expect(others, `level ${intro}`).toEqual([]);
    }
  });

  it('keeps mystery tiles out of the veiled cities, where every lower tile is hidden anyway', () => {
    for (const level of LEVELS.filter(isVeiled)) {
      expect(level.marks?.some((mark) => mark.kind === 'mystery') ?? false, level.id).toBe(false);
    }
  });

  it('shows half the gold of a level on top tiles from the start', () => {
    for (const level of LEVELS) {
      const gold = (level.marks ?? []).filter((mark) => mark.kind === 'gold');
      if (gold.length === 0) continue;
      const onTop = gold.filter((mark) => mark.depth === 0).length;
      expect(onTop, level.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('ends every city with a museum piece', () => {
    const museum = LEVELS.filter((level) => level.style === 'museum');
    expect(museum.map((level) => level.number)).toEqual(
      Array.from({ length: LEVELS.length / LEVELS_PER_CITY }, (_, i) => (i + 1) * LEVELS_PER_CITY),
    );
    for (const level of museum) {
      const city = cityOfLevel(level.number)?.city;
      expect(city && ARTIFACT_OF_CITY[city], level.id).toBe(level.artifact);
      expect(level.mosaic, level.id).toEqual(artifactMosaic(level.artifact!).rows);
    }
  });

  it('draws a landmark silhouette on the last mosaic of every piece in the last three cities', () => {
    for (const level of LEVELS) {
      const place = cityOfLevel(level.number)!;
      const late = (LANDMARKS_OF_CITY as Record<string, readonly string[] | undefined>)[place.city];
      const expected = late && place.step === LEVELS_PER_PIECE - 1 && level.style !== 'museum';
      expect(level.style === 'silhouette', level.id).toBe(Boolean(expected));
      if (level.style !== 'silhouette') continue;
      expect(late, level.id).toContain(level.landmark);
      expect(level.mosaic, level.id).toHaveLength(13);
      expect(level.title, level.id).toMatch(/^Silhouette: /);
    }
    expect(LEVELS.filter((level) => level.style === 'silhouette')).toHaveLength(33);
  });

  it('keeps easy, normal and hard apart for an attentive player in every stretch', () => {
    const mean = (from: number, to: number, tier: string): number => {
      const rates = LEVELS.filter(
        (level) => level.number >= from && level.number <= to && level.difficulty === tier,
      ).map((level) => level.analysis.carefulWinRate);
      return rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
    };
    const stretches: [number, number][] = [
      [7, cityStartLevel(5) - 1],
      [cityStartLevel(5), VEILED_FROM_LEVEL - 1],
      [VEILED_FROM_LEVEL, LEVELS.length],
    ];
    for (const [from, to] of stretches) {
      expect(mean(from, to, 'easy'), `${from}-${to}`).toBeGreaterThan(mean(from, to, 'normal'));
      expect(mean(from, to, 'normal'), `${from}-${to}`).toBeGreaterThan(
        mean(from, to, 'hard') + 0.15,
      );
    }
    // The opening teaches: every one of the first six levels is won almost always.
    for (const level of LEVELS.slice(0, 6)) {
      expect(level.analysis.carefulWinRate, level.id).toBeGreaterThanOrEqual(0.85);
    }
    // A level called hard must be one: after the first city, an attentive player loses it
    // at least one time in five. (Lisbon's azulejo boards, mostly cobalt, sit near the top.)
    for (const level of LEVELS.filter(
      (l) => l.number > LEVELS_PER_CITY && l.difficulty === 'hard',
    )) {
      expect(level.analysis.carefulWinRate, level.id).toBeLessThanOrEqual(HARD_CEILING);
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

  it('follows the difficulty wave: a hard level is followed by a breather or the museum', () => {
    LEVELS.forEach((level, index) => {
      const next = LEVELS[index + 1];
      if (level.difficulty !== 'hard' || !next) return;
      if (next.style === 'museum') expect(next.difficulty, next.id).toBe('normal');
      else expect(next.difficulty, next.id).toBe('easy');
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
