import type { LevelPlan } from '../src/core/generation/generateLevel';
import type { DifficultyTier, MosaicStyle } from '../src/core/level';

export const LEVEL_TOTAL = 40;

/** 2-3 normal levels, a hard one, then an easy breather. */
const WAVE: readonly DifficultyTier[] = [
  ...['easy', 'easy', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard'],
] as DifficultyTier[];

/** One city per chapter of eight levels; each city has its own mosaic tradition. */
const CHAPTER_STYLES: readonly MosaicStyle[] = ['kilim', 'roman', 'opus', 'seljuk', 'iznik'];
const LEVELS_PER_CHAPTER = 8;

const MOTIF_NAMES: Record<MosaicStyle, readonly string[]> = {
  kilim: [
    'First Knot',
    'Ram Horn',
    'Running Water',
    'Eye Medallion',
    'Hands on Hips',
    'Burdock',
    'Star Field',
    'Loom Border',
  ],
  roman: [
    'Threshold',
    'Chequer Frame',
    'Lozenge Hall',
    'Corner Fans',
    'Villa Floor',
    'Atrium',
    'Bath House',
    'Forum Panel',
  ],
  opus: [
    'Quincunx',
    'Roundel',
    'Porphyry Wheel',
    'Four Satellites',
    'Ambo Panel',
    'Nave Disc',
    'Gilded Ring',
    'Imperial Floor',
  ],
  seljuk: [
    'Eight Point',
    'Caravan Star',
    'Portal Knot',
    'Medrese Ceiling',
    'Octagon Heart',
    'Turquoise Dome',
    'Minaret Band',
    'Sultan Star',
  ],
  iznik: [
    'Tulip Bud',
    'Carnation',
    'Saz Leaf',
    'Hyacinth',
    'Cintamani',
    'Rumi Scroll',
    'Spring Garden',
    'Kiln Masterpiece',
  ],
};

export interface PlannedLevel {
  readonly plan: LevelPlan;
  /** Accepted range of the casual-player win rate in classic mode. */
  readonly winRateBand: readonly [number, number];
}

const WIN_RATE_BANDS: Record<DifficultyTier, readonly [number, number]> = {
  easy: [0.6, 1],
  normal: [0.22, 0.65],
  hard: [0.05, 0.3],
};

const EARLY_LEVEL_BANDS: Record<DifficultyTier, readonly [number, number]> = {
  easy: [0.75, 1],
  normal: [0.45, 0.9],
  hard: [0.2, 0.5],
};

const EARLY_LEVEL_LIMIT = 6;

function colorsFor(number: number, tier: DifficultyTier): number {
  const base = number <= 2 ? 3 : number <= 10 ? 4 : number <= 24 ? 5 : 6;
  return tier === 'easy' ? Math.max(3, base - 1) : base;
}

function triplesFor(number: number, tier: DifficultyTier): number {
  if (number === 1) return 4;
  const base = 7 + number * 0.5;
  if (tier === 'easy') return Math.min(12, Math.round(base * 0.6));
  if (tier === 'hard') return Math.round(base * 1.3);
  return Math.round(base);
}

function gridSizeFor(number: number, tier: DifficultyTier): number {
  if (number <= 4) return 9;
  if (tier === 'hard' || number > 16) return 13;
  return 11;
}

export function planLevel(number: number): PlannedLevel {
  const tier = WAVE[number - 1];
  if (!tier) throw new Error(`no plan for level ${number}`);
  const chapter = Math.floor((number - 1) / LEVELS_PER_CHAPTER);
  const style = CHAPTER_STYLES[chapter] as MosaicStyle;
  const motif = MOTIF_NAMES[style][(number - 1) % LEVELS_PER_CHAPTER] as string;
  const depthBase = { easy: 2.2, normal: 3, hard: 3.8 }[tier];
  const decoyBase = { easy: 0.05, normal: 0.25, hard: 0.5 }[tier];
  return {
    plan: {
      id: `level-${String(number).padStart(3, '0')}`,
      number,
      title: `${style[0]?.toUpperCase()}${style.slice(1)}: ${motif}`,
      style,
      difficulty: tier,
      gridSize: gridSizeFor(number, tier),
      colors: colorsFor(number, tier),
      triples: triplesFor(number, tier),
      averageDepth: depthBase + number * 0.02,
      decoyRate: Math.min(0.7, decoyBase + number * 0.004),
    },
    winRateBand: number <= EARLY_LEVEL_LIMIT ? EARLY_LEVEL_BANDS[tier] : WIN_RATE_BANDS[tier],
  };
}

export function waveTier(number: number): DifficultyTier | undefined {
  return WAVE[number - 1];
}
