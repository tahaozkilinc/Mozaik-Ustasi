import { analyzeLevel } from './generation/analyze';
import { generateCandidate, type LevelPlan } from './generation/generateLevel';
import { MOSAIC_STYLES, type LevelDefinition, type MosaicStyle } from './level';

/** Museum pieces are fixed pictures that belong to their city's finale, not to a daily. */
// Museum pieces and landmark silhouettes are drawings, not patterns, so the daily mosaic skips them.
const DAILY_STYLES = MOSAIC_STYLES.filter((style) => style !== 'museum' && style !== 'silhouette');
import { hashSeed } from './rng';

const DAILY_SEED_ATTEMPTS = 8;
/** Provable boards to look through for one that needs four basket slots; keeps opening quick. */
const DAILY_PRESSURE_TRIES = 4;
const DAILY_MIN_PEAK = 4;
const DAILY_PLAYOUTS = 80;
const DAILY_NODE_BUDGET = 150_000;
const MS_PER_DAY = 86_400_000;

/** Local calendar date, so the daily mosaic changes at the player's midnight. */
export function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function dayIndex(key: string): number {
  return Math.floor(Date.parse(`${key}T00:00:00Z`) / MS_PER_DAY);
}

export function dailyPlan(key: string): LevelPlan {
  const style = DAILY_STYLES[dayIndex(key) % DAILY_STYLES.length] as MosaicStyle;
  const seed = hashSeed(key);
  return {
    id: `daily-${key}`,
    number: 0,
    title: `Daily ${key}`,
    style,
    difficulty: 'normal',
    gridSize: 11,
    colors: 5 + (seed % 2),
    triples: 14 + (seed % 5),
    averageDepth: 4.6,
    decoyRate: 0.45,
  };
}

/**
 * Generated on the device from the date alone, so it works offline and every player
 * gets the same mosaic on the same day.
 */
export function dailyLevel(key: string): LevelDefinition {
  const plan = dailyPlan(key);
  const base = hashSeed(plan.id);
  let fallback: LevelDefinition | null = null;
  let provable = 0;
  for (let attempt = 0; attempt < DAILY_SEED_ATTEMPTS; attempt++) {
    const seed = (base + attempt) >>> 0;
    const candidate = generateCandidate(plan, seed);
    const analysis = analyzeLevel(candidate, {
      playouts: DAILY_PLAYOUTS,
      nodeBudget: DAILY_NODE_BUDGET,
      seed,
    });
    if (!analysis) continue;
    const level = { ...candidate, analysis };
    if (analysis.peakBasket >= DAILY_MIN_PEAK) return level;
    fallback ??= level;
    if (++provable >= DAILY_PRESSURE_TRIES) break;
  }
  if (fallback) return fallback;
  throw new Error(`no provable daily mosaic for ${key}`);
}
