/**
 * Points and stars. A triple is worth 100, and every link of a combo chain adds 50 more
 * (up to +250). Finishing adds a flat bonus, and finishing without a booster adds another.
 * Stars compare the result with what the level's size makes possible, so a long level is
 * not easier to three-star than a short one.
 */
export const TRIPLE_POINTS = 100;
export const COMBO_STEP_POINTS = 50;
export const MAX_COMBO_STEPS = 5;
export const FINISH_BONUS = 500;
export const NO_BOOSTER_BONUS = 500;
export const MAX_STARS = 3;

export function triplePoints(combo: number): number {
  const steps = Math.min(MAX_COMBO_STEPS, Math.max(0, Math.floor(combo) - 1));
  return TRIPLE_POINTS + steps * COMBO_STEP_POINTS;
}

export function finalScore(tripleTotal: number, boostersUsed: number): number {
  return tripleTotal + FINISH_BONUS + (boostersUsed === 0 ? NO_BOOSTER_BONUS : 0);
}

/** Score needed for two and three stars on a level of this many triples. */
export function starThresholds(triples: number): { two: number; three: number } {
  return {
    two: triples * 110 + FINISH_BONUS,
    three: triples * 150 + FINISH_BONUS + NO_BOOSTER_BONUS,
  };
}

/** Winning is always worth one star. */
export function starsFor(score: number, triples: number): number {
  const { two, three } = starThresholds(triples);
  if (score >= three) return 3;
  if (score >= two) return 2;
  return 1;
}

export interface LevelRecord {
  readonly score: number;
  readonly stars: number;
}

/** Keeps the better score and the better star count, which may come from different runs. */
export function bestRecord(previous: LevelRecord | undefined, run: LevelRecord): LevelRecord {
  if (!previous) return run;
  return {
    score: Math.max(previous.score, run.score),
    stars: Math.max(previous.stars, run.stars),
  };
}
