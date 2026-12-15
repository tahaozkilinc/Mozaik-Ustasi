import { analyzeLevel } from './generation/analyze';
import { generateCandidate, type LevelPlan } from './generation/generateLevel';
import { MOSAIC_STYLES, type LevelDefinition, type MosaicStyle } from './level';
import { hashSeed } from './rng';

const DAILY_SEED_ATTEMPTS = 8;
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
  const style = MOSAIC_STYLES[dayIndex(key) % MOSAIC_STYLES.length] as MosaicStyle;
  const seed = hashSeed(key);
  return {
    id: `daily-${key}`,
    number: 0,
    title: `Daily ${key}`,
    style,
    difficulty: 'normal',
    gridSize: 11,
    colors: 4 + (seed % 2),
    triples: 14 + (seed % 5),
    averageDepth: 3,
    decoyRate: 0.3,
  };
}

/**
 * Generated on the device from the date alone, so it works offline and every player
 * gets the same mosaic on the same day.
 */
export function dailyLevel(key: string): LevelDefinition {
  const plan = dailyPlan(key);
  const base = hashSeed(plan.id);
  for (let attempt = 0; attempt < DAILY_SEED_ATTEMPTS; attempt++) {
    const seed = (base + attempt) >>> 0;
    const candidate = generateCandidate(plan, seed);
    const analysis = analyzeLevel(candidate, {
      playouts: DAILY_PLAYOUTS,
      nodeBudget: DAILY_NODE_BUDGET,
      seed,
    });
    if (analysis) return { ...candidate, analysis };
  }
  throw new Error(`no provable daily mosaic for ${key}`);
}
