import type { LevelPlan } from '../src/core/generation/generateLevel';
import { ARTIFACT_OF_CITY, type ArtifactId } from '../src/core/artifacts';
import type { DifficultyTier, MosaicStyle } from '../src/core/level';
import { cityOfLevel } from '../src/core/meta';

export const LEVEL_TOTAL = 180;

/** 2-3 normal levels, a hard one, then an easy breather; the last level is a hard finale. */
const WAVE: readonly DifficultyTier[] = [
  ...['easy', 'easy', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard'],
  // Samarkand, Delft and Jaipur: fewer breathers, and the lower tiles are veiled.
  ...['easy', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard'],
  // Cairo, Isfahan and Cusco keep the veil and the tight bands.
  ...['easy', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'hard', 'easy'],
  ...['normal', 'normal', 'normal', 'hard'],
] as DifficultyTier[];

/** One city per chapter of twelve levels; each city has its own mosaic tradition. */
const CHAPTER_STYLES: readonly MosaicStyle[] = [
  'kilim',
  'roman',
  'opus',
  'seljuk',
  'iznik',
  'zellige',
  'azulejo',
  'talavera',
  'seigaiha',
  'girih',
  'delft',
  'jaali',
  'faience',
  'carpet',
  'tocapu',
];
const LEVELS_PER_CHAPTER = 12;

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
    'Nomad Tent',
    'Bird Pair',
    'Wolf Track',
    'Dowry Chest',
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
    'Peristyle',
    'Library Steps',
    'Theatre Gate',
    'Harbour Road',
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
    'Cistern Vault',
    'Hippodrome',
    'Chora Ring',
    'Golden Gate',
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
    'Tile Mihrab',
    'Whirling Rose',
    'Han Courtyard',
    'Mevlana Green',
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
    'Pomegranate',
    'Cloud Band',
    'Rose Branch',
    'Palace Panel',
  ],
  zellige: [
    'Khatam Star',
    'Medina Gate',
    'Riad Fountain',
    'Tannery Vats',
    'Cedar Ceiling',
    'Brass Lantern',
    'Mosaic Mihrab',
    'Saffron Souk',
    'Courtyard Floor',
    'Blue Gate',
    'Andalusian Arch',
    'Sixteen Points',
  ],
  azulejo: [
    'Corner Ring',
    'River Tile',
    'Tram Line',
    'Chequer Wall',
    'Caravel',
    'Cloister Panel',
    'Fado Night',
    'Pombaline Facade',
    'Garden Bench',
    'Tower Steps',
    'Harbour Light',
    'Royal Panel',
  ],
  talavera: [
    'Sun Flower',
    'Market Jar',
    'Bell Tower',
    'Marigold',
    'Hummingbird',
    'Kitchen Wall',
    'Volcano Sky',
    'Fountain Rim',
    'Paper Banner',
    'Courtyard Pot',
    'Cathedral Dome',
    'Puebla Star',
  ],
  seigaiha: [
    'Small Waves',
    'Plum Blossom',
    'Temple Bell',
    'Stone Lantern',
    'Koi Pond',
    'Maple Bridge',
    'Bamboo Grove',
    'Tea House',
    'Torii Path',
    'Moon Garden',
    'Pagoda',
    'Great Wave',
  ],
  girih: [
    'Five Points',
    'Strapwork',
    'Turquoise Dome',
    'Registan Gate',
    'Kufic Brick',
    'Star and Cross',
    'Observatory',
    'Caravan Star',
    'Muqarnas',
    'Silk Road',
    'Tile Cutter',
    'Blue City',
  ],
  delft: [
    'Ox Head',
    'Spider Corner',
    'Windmill Sail',
    'Tulip Vase',
    'Canal Ring',
    'Blue Roundel',
    'Ship Tile',
    'Pomegranate',
    'Star Corner',
    'Fishing Boat',
    'Lily Panel',
    'Golden Age',
  ],
  jaali: [
    'Lattice',
    'Cusped Arch',
    'Lotus',
    'Peacock Eye',
    'Pink Screen',
    'Marigold',
    'Sun Window',
    'Elephant Gate',
    'Star Jaali',
    'Mirror Hall',
    'Kite Festival',
    'Palace of Winds',
  ],
  faience: [
    'Lotus Bud',
    'Papyrus',
    'Winged Sun',
    'Scarab',
    'Nile Blue',
    'Ankh',
    'Broad Collar',
    'Faience Hippo',
    'Djed Pillar',
    'Cartouche',
    'Temple Frieze',
    'Golden Disk',
  ],
  carpet: [
    'Herati',
    'Boteh',
    'Shah Abbasi',
    'Garden Carpet',
    'Vase Carpet',
    'Hunting Scene',
    'Cloud Band',
    'Rosette',
    'Arabesque',
    'Prayer Niche',
    'Four Gardens',
    'Medallion',
  ],
  tocapu: [
    'Chakana',
    'Step Fret',
    'Inca Key',
    'Sun Gate',
    'Andes Terrace',
    'Quipu',
    'Condor',
    'Llama Path',
    'Puma',
    'Rainbow',
    'Moon Temple',
    'Royal Tunic',
  ],
  museum: [],
};

export interface PlannedLevel {
  readonly plan: LevelPlan;
  /** Accepted range of the casual-player win rate in classic mode. */
  readonly winRateBand: readonly [number, number];
  /**
   * Fewest basket slots perfect play must use at its tightest moment. At 3 a careful
   * player never holds more than two loose tiles, so the level cannot be lost by planning.
   */
  readonly minPeak: number;
}

const WIN_RATE_BANDS: Record<DifficultyTier, readonly [number, number]> = {
  easy: [0.45, 0.9],
  normal: [0.06, 0.35],
  hard: [0.01, 0.12],
};

/** Between the tutorial and the full curve, so the step up is spread over a chapter. */
const RAMP_LEVEL_BANDS: Record<DifficultyTier, readonly [number, number]> = {
  easy: [0.55, 0.95],
  normal: [0.15, 0.5],
  hard: [0.05, 0.25],
};

const EARLY_LEVEL_BANDS: Record<DifficultyTier, readonly [number, number]> = {
  easy: [0.75, 1],
  normal: [0.45, 0.9],
  hard: [0.2, 0.5],
};

/** Hard levels differ from normal ones by length and a lower win band, not by peak. */
const MIN_PEAKS: Record<DifficultyTier, number> = { easy: 3, normal: 4, hard: 4 };

/** The last three cities: tighter bands than the rest, on top of the face-down lower tiles. */
const SILK_ROAD_FROM = 109;
const SILK_ROAD_BANDS: Record<DifficultyTier, readonly [number, number]> = {
  easy: [0.45, 0.85],
  normal: [0.03, 0.22],
  hard: [0.005, 0.05],
};

/** The tutorial stretch keeps the gentle bands, then the ramp eases into the full curve. */
const EARLY_LEVEL_LIMIT = 6;
const RAMP_LEVEL_LIMIT = 14;
/** Basket pressure starts a little after the tutorial, so the step is not felt at once. */
const PRESSURE_FROM_LEVEL = 9;

function colorsFor(number: number, tier: DifficultyTier): number {
  const base = number <= 2 ? 3 : number <= 5 ? 4 : number <= 10 ? 5 : 6;
  // Easy levels are breathers: two colours fewer keeps them short and calm.
  return tier === 'easy' ? Math.max(3, base - 2) : base;
}

/** Length grows slowly: later levels get harder through tighter boards, not more tapping. */
/** Length stops growing here: the board holds 105 tiles, and longer levels only add tapping. */
const LENGTH_GROWTH_LIMIT = 72;
/** 15 stacks of 7 tiles. */
const MAX_TRIPLES = 35;

function triplesFor(number: number, tier: DifficultyTier): number {
  if (number === 1) return 4;
  const base = 8 + Math.min(number, LENGTH_GROWTH_LIMIT) * 0.3;
  if (tier === 'easy') return Math.min(16, Math.round(base * 0.6));
  if (tier === 'hard') return Math.min(MAX_TRIPLES, Math.round(base * 1.25));
  return Math.round(base);
}

function gridSizeFor(number: number, tier: DifficultyTier): number {
  if (number <= 4) return 9;
  if (tier === 'hard' || number > 16) return 13;
  return 11;
}

const ARTIFACT_TITLES: Record<ArtifactId, string> = {
  depas: 'Depas Cup',
  beeCoin: 'Bee Coin',
  peacock: 'Peacock Mosaic',
  eagle: 'Double-Headed Eagle',
  iznikPlate: 'Iznik Dish',
  lantern: 'Brass Lantern',
  caravel: 'Caravel Panel',
  talaveraJar: 'Talavera Jar',
  fan: 'Folding Fan',
  astrolabe: 'Astrolabe',
  tulipVase: 'Tulip Vase',
  elephant: 'Painted Elephant',
  mask: 'Pharaoh Mask',
  medallion: 'Carpet Medallion',
  unku: 'Inca Tunic',
};

/** Each city ends on a museum piece: its last level paints an object from its museums. */
function museumFinale(number: number): ArtifactId | undefined {
  if (number % LEVELS_PER_CHAPTER !== 0) return undefined;
  const city = cityOfLevel(number)?.city;
  return city ? ARTIFACT_OF_CITY[city] : undefined;
}

export function planLevel(number: number): PlannedLevel {
  const tier = WAVE[number - 1];
  if (!tier) throw new Error(`no plan for level ${number}`);
  const early = number <= EARLY_LEVEL_LIMIT;
  const chapter = Math.floor((number - 1) / LEVELS_PER_CHAPTER);
  const style = CHAPTER_STYLES[chapter] as MosaicStyle;
  const motif = MOTIF_NAMES[style][(number - 1) % LEVELS_PER_CHAPTER] as string;
  const artifact = museumFinale(number);
  // Fewer, deeper stacks leave fewer good taps on show; decoys fill the basket with strays.
  const depthBase = early ? 2.4 : { easy: 3, normal: 4.6, hard: 5.6 }[tier];
  const decoyBase = early ? 0.1 : { easy: 0.05, normal: 0.4, hard: 0.6 }[tier];
  return {
    plan: {
      id: `level-${String(number).padStart(3, '0')}`,
      number,
      title: artifact
        ? `Museum: ${ARTIFACT_TITLES[artifact]}`
        : `${style[0]?.toUpperCase()}${style.slice(1)}: ${motif}`,
      style: artifact ? 'museum' : style,
      difficulty: tier,
      gridSize: artifact ? 13 : gridSizeFor(number, tier),
      colors: colorsFor(number, tier),
      triples: triplesFor(number, tier),
      averageDepth: depthBase + number * 0.02,
      decoyRate: tier === 'easy' ? decoyBase : Math.min(0.85, decoyBase + number * 0.004),
      ...(artifact ? { artifact } : {}),
    },
    winRateBand: early
      ? EARLY_LEVEL_BANDS[tier]
      : number <= RAMP_LEVEL_LIMIT
        ? RAMP_LEVEL_BANDS[tier]
        : number >= SILK_ROAD_FROM
          ? SILK_ROAD_BANDS[tier]
          : WIN_RATE_BANDS[tier],
    minPeak: number < PRESSURE_FROM_LEVEL ? 3 : MIN_PEAKS[tier],
  };
}

export function waveTier(number: number): DifficultyTier | undefined {
  return WAVE[number - 1];
}
