import { describe, expect, it } from 'vitest';
import { RIVALS, rivalScore, standings } from './leaderboard';
import {
  bestRecord,
  finalScore,
  FINISH_BONUS,
  NO_BOOSTER_BONUS,
  starsFor,
  starThresholds,
  triplePoints,
} from './score';

describe('score', () => {
  it('pays more for each link of a combo chain, up to a cap', () => {
    expect(triplePoints(1)).toBe(100);
    expect(triplePoints(2)).toBe(150);
    expect(triplePoints(4)).toBe(250);
    expect(triplePoints(6)).toBe(350);
    expect(triplePoints(20)).toBe(350);
  });

  it('adds the finishing bonus, and another without boosters', () => {
    expect(finalScore(1000, 0)).toBe(1000 + FINISH_BONUS + NO_BOOSTER_BONUS);
    expect(finalScore(1000, 2)).toBe(1000 + FINISH_BONUS);
  });

  it('gives one star for any win and three only for fast chains without boosters', () => {
    const triples = 20;
    const slowest = finalScore(triples * 100, 1);
    expect(starsFor(slowest, triples)).toBe(1);
    const { two, three } = starThresholds(triples);
    expect(starsFor(two, triples)).toBe(2);
    expect(starsFor(three, triples)).toBe(3);
    // A booster costs the bonus that three stars needs unless the chains carry it.
    expect(starsFor(finalScore(triples * 150, 1), triples)).toBe(2);
  });

  it('keeps the best score and the most stars', () => {
    expect(bestRecord(undefined, { score: 10, stars: 1 })).toEqual({ score: 10, stars: 1 });
    expect(bestRecord({ score: 900, stars: 1 }, { score: 700, stars: 2 })).toEqual({
      score: 900,
      stars: 2,
    });
  });
});

describe('leaderboard', () => {
  it('ranks the player among the masters, best first, and wins ties', () => {
    const scores = RIVALS.map(rivalScore).sort((a, b) => b - a);
    const table = standings(scores[3] ?? 0, 'troy');
    expect(table).toHaveLength(RIVALS.length + 1);
    expect(table.find((row) => row.you)?.rank).toBe(4);
    for (let i = 1; i < table.length; i++) {
      expect(table[i - 1]!.score).toBeGreaterThanOrEqual(table[i]!.score);
    }
  });

  it('puts a new player last and a perfect player first', () => {
    expect(standings(0, null).at(-1)?.you).toBe(true);
    expect(standings(180 * 10_000, null)[0]?.you).toBe(true);
  });
});
