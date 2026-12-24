import type { LevelPlan } from '../src/core/generation/generateLevel';
import { NO_MARKS, type MarkPlan } from '../src/core/generation/marks';
import { ARTIFACT_OF_CITY, type ArtifactId } from '../src/core/artifacts';
import {
  MARK_INTRO_LEVEL,
  VEILED_FROM_LEVEL,
  type DifficultyTier,
  type MosaicStyle,
  type TileMark,
} from '../src/core/level';
import { CITY_IDS, cityOfLevel, LEVELS_PER_CITY, LEVELS_PER_PIECE } from '../src/core/meta';
import {
  LANDMARKS_OF_CITY,
  SKY_MOODS,
  type LandmarkId,
  type LandmarkPainting,
} from '../src/core/landmarks';

export const LEVEL_TOTAL = CITY_IDS.length * LEVELS_PER_CITY;

/**
 * One city is 36 mosaics. Inside it the pressure rises in small waves: two or three normal
 * levels, a hard one, then an easy breather, and the city ends on its museum piece.
 */
const CITY_WAVE: readonly DifficultyTier[] = [
  ...['easy', 'normal', 'normal', 'hard'],
  ...['easy', 'normal', 'normal', 'normal', 'hard'],
  ...['easy', 'normal', 'normal', 'hard'],
  ...['easy', 'normal', 'normal', 'normal', 'hard'],
  ...['easy', 'normal', 'normal', 'hard'],
  ...['easy', 'normal', 'normal', 'normal', 'hard'],
  ...['easy', 'normal', 'normal', 'hard'],
  ...['easy', 'normal', 'normal', 'hard', 'normal'],
] as DifficultyTier[];
if (CITY_WAVE.length !== LEVELS_PER_CITY) throw new Error('CITY_WAVE must cover one city');

/** Special tiles grow at the same pace per city whatever a city's length in levels. */
const CITY_SCALE = LEVELS_PER_CITY / 24;

/** Troy teaches: a longer run-in before the first hard level. */
const FIRST_CITY_WAVE: readonly DifficultyTier[] = [
  ...['easy', 'easy', 'normal', 'normal', 'easy', 'normal', 'normal', 'normal', 'hard'],
  ...CITY_WAVE.slice(9),
] as DifficultyTier[];

const WAVE: readonly DifficultyTier[] = Array.from({ length: LEVEL_TOTAL }, (_, i) => {
  const wave = i < CITY_WAVE.length ? FIRST_CITY_WAVE : CITY_WAVE;
  return wave[i % CITY_WAVE.length] as DifficultyTier;
});

/** One city per chapter; each city has its own mosaic tradition. */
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
  'tessera',
  'alicatado',
  'batik',
];
const LEVELS_PER_CHAPTER = LEVELS_PER_CITY;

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
  tessera: [
    'Starry Vault',
    'Gold Ground',
    'Jewelled Cross',
    'Vine Scroll',
    'Peacock Eye',
    'Lamb Frieze',
    'Apse Shell',
    'Laurel Wreath',
    'Pearl Border',
    'Fountain of Life',
    'Palm Arcade',
    'Emperor Panel',
  ],
  alicatado: [
    'Eight Points',
    'Lion Court',
    'Myrtle Pool',
    'Lattice Window',
    'Star Ceiling',
    'Arch of Lace',
    'Garden Path',
    'Water Stair',
    'Twelve Lions',
    'Cut Tile Wheel',
    'Sultana Garden',
    'Red Fort',
  ],
  batik: [
    'Kawung',
    'Parang',
    'Truntum',
    'Sido Mukti',
    'Lotus Pond',
    'Garuda Wing',
    'Rice Terrace',
    'Shadow Puppet',
    'Gamelan',
    'Banyan Tree',
    'Royal Kris',
    'Sultan Court',
  ],
  silhouette: [],
  museum: [],
};

const LANDMARK_TITLES: Record<LandmarkId, string> = {
  belltower: 'Bell Tower',
  basilica: 'Octagon Church',
  cypresses: 'Cypress Hill',
  mausoleum: 'Round Tomb',
  comares: 'Palace Tower',
  archway: 'Horseshoe Arch',
  fountain: 'Garden Fountain',
  pomegranate: 'Pomegranate',
  stupa: 'Stupa',
  candi: 'Temple Spire',
  volcano: 'Volcano',
  palms: 'Coconut Palm',
};

/**
 * From Ravenna on, the last mosaic of every piece is a landmark seen against the sky.
 * Each landmark comes back at another time of day, sometimes from the other side.
 */
function silhouetteFor(number: number): LandmarkPainting | undefined {
  const place = cityOfLevel(number);
  const landmarks = place ? LANDMARKS_OF_CITY[place.city] : undefined;
  if (!place || !landmarks || place.step !== LEVELS_PER_PIECE - 1 || museumFinale(number)) {
    return undefined;
  }
  const piece = place.piece;
  return {
    landmark: landmarks[piece % landmarks.length] as LandmarkId,
    sky: SKY_MOODS[(piece + Math.floor(piece / 4)) % SKY_MOODS.length] as LandmarkPainting['sky'],
    mirror: piece >= 4 && piece < 8,
  };
}

export interface PlannedLevel {
  readonly plan: LevelPlan;
  /** Accepted range of the careful player's first-try win rate in classic mode. */
  readonly winRateBand: readonly [number, number];
  /**
   * Fewest basket slots perfect play must use at its tightest moment. At 3 a careful
   * player never holds more than two loose tiles, so the level cannot be lost by planning.
   */
  readonly minPeak: number;
}

type Bands = Record<DifficultyTier, readonly [number, number]>;

/**
 * Targets for the careful player's first try. A real player also has boosters and a
 * "continue", so a hard level at 0.3 is a level most people finish on the second or third
 * go, which is what makes a win feel earned without the game feeling unfair.
 */
const TUTORIAL_BANDS: Bands = { easy: [0.97, 1], normal: [0.88, 1], hard: [0.6, 0.85] };
/** Troy, after the tutorial: the first hard levels are a step up, not a wall. */
const FIRST_CITY_BANDS: Bands = { easy: [0.95, 1], normal: [0.78, 0.95], hard: [0.55, 0.78] };
const EARLY_BANDS: Bands = { easy: [0.92, 1], normal: [0.72, 0.92], hard: [0.45, 0.68] };
const MID_BANDS: Bands = { easy: [0.88, 1], normal: [0.58, 0.85], hard: [0.3, 0.52] };
/** From Samarkand the lower tiles lie face down; the bands still ease a touch. */
const LATE_BANDS: Bands = { easy: [0.82, 1], normal: [0.5, 0.78], hard: [0.22, 0.45] };

const TUTORIAL_LIMIT = 6;
const EARLY_LIMIT = 2 * LEVELS_PER_CITY;

function bandsFor(number: number): Bands {
  if (number <= TUTORIAL_LIMIT) return TUTORIAL_BANDS;
  if (number <= LEVELS_PER_CITY) return FIRST_CITY_BANDS;
  if (number <= EARLY_LIMIT) return EARLY_BANDS;
  return number >= VEILED_FROM_LEVEL ? LATE_BANDS : MID_BANDS;
}

/** Hard levels differ from normal ones by length and a lower win band, not by peak. */
const MIN_PEAKS: Record<DifficultyTier, number> = { easy: 3, normal: 4, hard: 4 };

/** Basket pressure starts a little after the tutorial, so the step is not felt at once. */
const PRESSURE_FROM_LEVEL = 9;

/**
 * The game grew from 180 to 648 levels without getting longer per level: board size,
 * colours, depth and decoys follow the old curve once per piece, not once per level.
 */
const pace = (number: number): number => Math.ceil(number / LEVELS_PER_PIECE);

function colorsFor(number: number, tier: DifficultyTier): number {
  const base = number <= 2 ? 3 : number <= 5 ? 4 : number <= 14 ? 5 : 6;
  // Easy levels are breathers: two colours fewer keeps them short and calm.
  return tier === 'easy' ? Math.max(3, base - 2) : base;
}

/** Length stops growing here: the board holds 105 tiles, and longer levels only add tapping. */
const LENGTH_GROWTH_LIMIT = 72;
/** 15 stacks of 7 tiles. */
const MAX_TRIPLES = 35;

function triplesFor(number: number, tier: DifficultyTier): number {
  if (number === 1) return 4;
  if (number === 2) return 6;
  const base = 8 + Math.min(pace(number), LENGTH_GROWTH_LIMIT) * 0.3;
  if (tier === 'easy') return Math.min(16, Math.round(base * 0.6));
  if (tier === 'hard') return Math.min(MAX_TRIPLES, Math.round(base * 1.25));
  return Math.round(base);
}

function gridSizeFor(number: number, tier: DifficultyTier): number {
  if (number <= 4) return 9;
  if (tier === 'hard' || number > LEVELS_PER_CITY) return 13;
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
  doves: 'Doves at the Bowl',
  wingedVase: 'Winged Vase',
  gong: 'Gamelan Gong',
};

/** Each city ends on a museum piece: its last level paints an object from its museums. */
function museumFinale(number: number): ArtifactId | undefined {
  if (number % LEVELS_PER_CHAPTER !== 0) return undefined;
  const city = cityOfLevel(number)?.city;
  return city ? ARTIFACT_OF_CITY[city] : undefined;
}

/**
 * Special tiles by level. A mark appears alone (gold aside) on the level that introduces
 * it, then joins the mix and slowly grows. Easy levels and museum finales only get gold:
 * breathers stay breathers. Mystery tiles stop where the veil starts, which hides every
 * lower tile anyway.
 */
const INTRO_BAND: readonly [number, number] = [0.8, 0.97];

export function marksFor(number: number, tier: DifficultyTier, museum: boolean): MarkPlan {
  const since = (kind: TileMark): number => number - MARK_INTRO_LEVEL[kind];
  const introduces = (Object.keys(MARK_INTRO_LEVEL) as TileMark[]).find(
    (kind) => MARK_INTRO_LEVEL[kind] === number,
  );
  const gold =
    since('gold') < 0
      ? 0
      : introduces === 'gold' || museum
        ? 4
        : tier === 'easy'
          ? 3
          : number % 3 === 0
            ? 2
            : 0;
  if (museum || tier === 'easy' || since('gold') < 0) return { ...NO_MARKS, gold };
  if (introduces === 'seal') return { ...NO_MARKS, gold, seals: 1, sealMax: 1 };
  if (introduces === 'crack') return { ...NO_MARKS, gold, cracks: 1, crackSlack: 8 };
  if (introduces === 'mystery') return { ...NO_MARKS, gold, mystery: 4 };

  const plan = { ...NO_MARKS, gold };
  if (since('seal') > 0) {
    const growth = Math.floor(since('seal') / (48 * CITY_SCALE));
    plan.seals =
      tier === 'hard' ? Math.min(4, 2 + growth) : number % 3 === 1 ? 0 : Math.min(3, 1 + growth);
    plan.sealMax = Math.min(5, 2 + Math.floor(since('seal') / (40 * CITY_SCALE)));
  }
  if (since('crack') > 0) {
    plan.cracks =
      tier === 'hard'
        ? Math.min(3, 1 + Math.floor(since('crack') / (72 * CITY_SCALE)))
        : number % 2 === 0
          ? 1
          : 0;
    plan.crackSlack = Math.max(3, 7 - Math.floor(since('crack') / (48 * CITY_SCALE)));
  }
  if (since('mystery') > 0 && number < VEILED_FROM_LEVEL) plan.mystery = 2 + (number % 3);
  return plan;
}

export function planLevel(number: number): PlannedLevel {
  const tier = WAVE[number - 1];
  if (!tier) throw new Error(`no plan for level ${number}`);
  const early = number <= TUTORIAL_LIMIT;
  const chapter = Math.floor((number - 1) / LEVELS_PER_CHAPTER);
  const style = CHAPTER_STYLES[chapter] as MosaicStyle;
  const place = cityOfLevel(number);
  const motif = MOTIF_NAMES[style][place?.piece ?? 0] as string;
  const artifact = museumFinale(number);
  const landmark = silhouetteFor(number);
  const step = ['', ' II', ' III'][place?.step ?? 0] ?? '';
  // Fewer, deeper stacks leave fewer good taps on show; decoys fill the basket with strays.
  const depthBase = early ? 2.4 : { easy: 3, normal: 4.6, hard: 5.6 }[tier];
  const decoyBase = early ? 0.1 : { easy: 0.05, normal: 0.4, hard: 0.6 }[tier];
  return {
    plan: {
      id: `level-${String(number).padStart(3, '0')}`,
      number,
      title: artifact
        ? `Museum: ${ARTIFACT_TITLES[artifact]}`
        : landmark
          ? `Silhouette: ${LANDMARK_TITLES[landmark.landmark]}, ${landmark.sky}`
          : `${style[0]?.toUpperCase()}${style.slice(1)}: ${motif}${step}`,
      style: artifact ? 'museum' : landmark ? 'silhouette' : style,
      difficulty: tier,
      gridSize: artifact || landmark ? 13 : gridSizeFor(number, tier),
      colors: colorsFor(number, tier),
      triples: triplesFor(number, tier),
      averageDepth: depthBase + pace(number) * 0.02,
      decoyRate: tier === 'easy' ? decoyBase : Math.min(0.85, decoyBase + pace(number) * 0.004),
      ...(artifact ? { artifact } : {}),
      ...(landmark ? { landmark } : {}),
      marks: marksFor(number, tier, artifact !== undefined),
    },
    // A level that teaches a new tile is gentler than its tier, so the lesson is learnt by winning.
    winRateBand: Object.values(MARK_INTRO_LEVEL).includes(number)
      ? INTRO_BAND
      : bandsFor(number)[tier],
    minPeak: number < PRESSURE_FROM_LEVEL ? 3 : MIN_PEAKS[tier],
  };
}

export function waveTier(number: number): DifficultyTier | undefined {
  return WAVE[number - 1];
}
