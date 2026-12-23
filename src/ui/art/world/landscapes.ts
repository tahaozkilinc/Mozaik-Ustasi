import type { CityId } from '../../../core/meta';
import { mix, PALETTE as P } from '../../theme';
import type { Plant } from './flora';
import type { RidgeSpec } from './terrain';

/*
 * What lies around each city, back to front: far ranges, a strait or lake, nearer hills,
 * the trees that grow there and a few far landmarks. Heights are in scene units, where one
 * unit is one pixel of a city drawing (320 x 190), so the land and the city share a scale.
 */

export interface RangeLayer {
  readonly ridge: RidgeSpec;
  /** Earth colour before the air between viewer and range is laid over it. */
  readonly color: string;
  /** 0 is the farthest range, 1 the nearest: far ranges fade into the haze. */
  readonly depth: number;
  /** Stands on the far shore of the water rather than on the near land. */
  readonly beyondWater?: boolean;
  /** Fraction of the range's height above which there is snow. */
  readonly snow?: number;
  /** Lone peaks raised out of the ridge, as fractions of the width. */
  readonly cones?: readonly {
    readonly at: number;
    readonly height: number;
    readonly width: number;
    readonly snow?: boolean;
    readonly smoke?: boolean;
  }[];
  /** Plants along the crest: kind, spacing and height in units. */
  readonly plants?: { readonly kind: Plant; readonly every: number; readonly size: number };
  readonly texture?: 'terraces' | 'fields' | 'strata' | 'groves';
}

export type Landmark =
  | 'shoreHouses'
  | 'maidenTower'
  | 'bridge'
  | 'pagoda'
  | 'caravan'
  | 'windmills'
  | 'fortWall'
  | 'waterPalace'
  | 'farPyramids'
  | 'pigeonTowers'
  | 'sailboats'
  | 'feluccas'
  | 'caiques'
  | 'kasbah'
  | 'caravanserai'
  | 'aqueduct'
  | 'temple'
  | 'hillChapel';

export interface Landscape {
  readonly ranges: readonly RangeLayer[];
  /** Open water between the far ranges and the near land, in units. */
  readonly water?: { readonly depth: number; readonly color: string };
  /** Flat strips of canal water across the near land (polders). */
  readonly canals?: boolean;
  /** The near land is sand dunes rather than green or dry hills. */
  readonly dunes?: boolean;
  readonly ground: string;
  readonly groundFar: string;
  /** Trees at the edges of wide scenes, framing the view. */
  readonly framing: readonly Plant[];
  readonly blossom?: string;
  /** Flowers dotted in the foreground grass. */
  readonly flowers: readonly string[];
  /** Stripes of flower fields in the near land (tulips, lavender-blue agave). */
  readonly fieldStripes?: readonly string[];
  readonly landmarks: readonly Landmark[];
  /** Low banks of mist between ranges, as on Kyoto screens. */
  readonly mist?: boolean;
  readonly birds: 'gulls' | 'swallows' | 'ibis' | 'condor' | 'cranes' | 'storks';
}

const BLUE_HILL = mix(P.cobalt, P.green, 0.42);
const SEA = mix(P.turquoise, P.cobalt, 0.35);
const LAKE = mix(P.turquoise, P.cobalt, 0.2);
const NILE = mix(P.turquoise, P.green, 0.3);
const OLIVE = mix(P.green, P.sandDark, 0.42);
const DEEP_GREEN = mix(P.green, P.navy, 0.32);
const OCHRE = mix(P.saffron, P.sandDark, 0.55);
const TERRACOTTA = mix(P.coral, P.sandDark, 0.52);
const ROSE = mix(P.coral, P.creamDeep, 0.48);
const SLATE = mix(P.navy, P.sandDark, 0.42);
const DUNE = mix(P.saffron, P.sand, 0.5);
const GRASS = mix(P.green, P.saffron, 0.32);
const DRY = mix(P.saffron, P.sand, 0.35);

const r = (
  kind: RidgeSpec['kind'],
  height: number,
  frequency: number,
  seed: number,
): RidgeSpec => ({
  kind,
  height,
  frequency,
  seed,
});

export const LANDSCAPES: Readonly<Record<CityId, Landscape>> = {
  troy: {
    ranges: [
      {
        ridge: r('hills', 48, 2.2, 11),
        color: BLUE_HILL,
        depth: 0.1,
        beyondWater: true,
        plants: { kind: 'olive', every: 26, size: 4 },
      },
      { ridge: r('hills', 20, 1.8, 12), color: OLIVE, depth: 0.6, texture: 'groves' },
    ],
    water: { depth: 26, color: SEA },
    ground: DRY,
    groundFar: mix(DRY, OLIVE, 0.4),
    framing: ['pine', 'olive'],
    flowers: [P.coral, P.saffron],
    landmarks: ['sailboats'],
    birds: 'gulls',
  },
  ephesus: {
    ranges: [
      { ridge: r('peaks', 58, 2.2, 21), color: ROSE, depth: 0.05 },
      {
        ridge: r('hills', 30, 2.6, 22),
        color: OLIVE,
        depth: 0.55,
        plants: { kind: 'cypress', every: 34, size: 9 },
        texture: 'groves',
      },
    ],
    ground: DRY,
    groundFar: mix(DRY, OLIVE, 0.5),
    framing: ['cypress', 'olive'],
    flowers: [P.coral, P.creamLight],
    landmarks: ['temple'],
    birds: 'swallows',
  },
  byzantium: {
    ranges: [
      {
        ridge: r('hills', 40, 2.6, 31),
        color: BLUE_HILL,
        depth: 0.15,
        beyondWater: true,
        plants: { kind: 'cypress', every: 18, size: 7 },
      },
      { ridge: r('hills', 16, 2, 32), color: DEEP_GREEN, depth: 0.7 },
    ],
    water: { depth: 26, color: SEA },
    ground: GRASS,
    groundFar: mix(GRASS, DEEP_GREEN, 0.4),
    framing: ['cypress', 'plane'],
    blossom: mix(P.coral, P.creamLight, 0.45),
    flowers: [mix(P.coral, P.creamLight, 0.4), P.creamLight],
    landmarks: ['shoreHouses', 'maidenTower', 'caiques'],
    birds: 'gulls',
  },
  konya: {
    ranges: [
      {
        ridge: r('flat', 8, 1.2, 41),
        color: ROSE,
        depth: 0.05,
        cones: [{ at: 0.72, height: 78, width: 0.34, snow: true }],
      },
      {
        ridge: r('hills', 14, 1.4, 42),
        color: OCHRE,
        depth: 0.55,
        plants: { kind: 'poplar', every: 9, size: 10 },
        texture: 'fields',
      },
    ],
    ground: DRY,
    groundFar: mix(DRY, OCHRE, 0.3),
    fieldStripes: [mix(P.saffron, P.sand, 0.2), mix(P.green, P.saffron, 0.5)],
    framing: ['poplar', 'willow'],
    flowers: [P.coral, P.saffron],
    landmarks: ['caravanserai'],
    birds: 'storks',
  },
  ottoman: {
    ranges: [
      { ridge: r('hills', 62, 2, 51), color: BLUE_HILL, depth: 0.1, beyondWater: true },
      {
        ridge: r('hills', 20, 2.4, 52),
        color: DEEP_GREEN,
        depth: 0.65,
        plants: { kind: 'cypress', every: 22, size: 9 },
      },
    ],
    water: { depth: 28, color: LAKE },
    ground: GRASS,
    groundFar: mix(GRASS, DEEP_GREEN, 0.3),
    fieldStripes: [P.coral, mix(P.coral, P.creamLight, 0.4), P.saffron],
    framing: ['cypress', 'plane'],
    flowers: [P.coral, P.cobalt, P.saffron],
    landmarks: ['caiques'],
    birds: 'storks',
  },
  fez: {
    ranges: [
      { ridge: r('peaks', 84, 2, 61), color: SLATE, depth: 0.05, snow: 0.74 },
      {
        ridge: r('hills', 34, 2.2, 62),
        color: TERRACOTTA,
        depth: 0.55,
        plants: { kind: 'olive', every: 14, size: 5 },
        texture: 'groves',
      },
    ],
    ground: mix(OCHRE, P.sand, 0.4),
    groundFar: mix(OCHRE, OLIVE, 0.3),
    framing: ['palm', 'cedar'],
    flowers: [P.saffron, P.coral],
    landmarks: ['kasbah'],
    birds: 'storks',
  },
  lisbon: {
    ranges: [
      {
        ridge: r('hills', 42, 1.6, 71),
        color: BLUE_HILL,
        depth: 0.15,
        beyondWater: true,
        plants: { kind: 'pine', every: 20, size: 6 },
      },
      { ridge: r('hills', 18, 2, 72), color: OLIVE, depth: 0.7 },
    ],
    water: { depth: 32, color: SEA },
    ground: GRASS,
    groundFar: mix(GRASS, OLIVE, 0.4),
    framing: ['pine', 'jacaranda'],
    blossom: mix(lilac(), P.creamLight, 0.2),
    flowers: [mix(lilac(), P.creamLight, 0.3), P.saffron],
    landmarks: ['bridge', 'sailboats'],
    birds: 'gulls',
  },
  puebla: {
    ranges: [
      {
        ridge: r('flat', 10, 1, 81),
        color: SLATE,
        depth: 0.05,
        cones: [
          { at: 0.26, height: 96, width: 0.3, snow: true, smoke: true },
          { at: 0.64, height: 70, width: 0.42, snow: true },
        ],
      },
      {
        ridge: r('hills', 22, 1.8, 82),
        color: OCHRE,
        depth: 0.55,
        plants: { kind: 'agave', every: 10, size: 4 },
        texture: 'fields',
      },
    ],
    ground: mix(OCHRE, P.sand, 0.3),
    groundFar: mix(OCHRE, P.green, 0.25),
    fieldStripes: [mix(P.turquoise, P.green, 0.5), mix(P.turquoise, P.sand, 0.5)],
    framing: ['agave', 'jacaranda'],
    blossom: mix(lilac(), P.creamLight, 0.2),
    flowers: [P.coral, P.saffron, mix(lilac(), P.creamLight, 0.3)],
    landmarks: ['aqueduct'],
    birds: 'swallows',
  },
  kyoto: {
    ranges: [
      { ridge: r('hills', 74, 1.8, 91), color: BLUE_HILL, depth: 0.02 },
      { ridge: r('hills', 56, 2.4, 92), color: BLUE_HILL, depth: 0.25 },
      {
        ridge: r('hills', 40, 2.8, 93),
        color: DEEP_GREEN,
        depth: 0.45,
        plants: { kind: 'pine', every: 12, size: 7 },
      },
      { ridge: r('hills', 20, 3.2, 94), color: DEEP_GREEN, depth: 0.7 },
    ],
    ground: mix(GRASS, DEEP_GREEN, 0.25),
    groundFar: DEEP_GREEN,
    framing: ['cherry', 'pine'],
    blossom: mix(P.coral, P.creamLight, 0.62),
    flowers: [mix(P.coral, P.creamLight, 0.55), P.creamLight],
    landmarks: ['pagoda'],
    mist: true,
    birds: 'cranes',
  },
  samarkand: {
    ranges: [
      { ridge: r('peaks', 72, 1.8, 101), color: ROSE, depth: 0.05, snow: 0.74 },
      {
        ridge: r('dunes', 18, 1.6, 102),
        color: DUNE,
        depth: 0.5,
      },
    ],
    dunes: true,
    ground: mix(DUNE, P.sand, 0.4),
    groundFar: mix(DUNE, OCHRE, 0.3),
    framing: ['poplar', 'plane'],
    flowers: [P.coral, P.saffron],
    landmarks: ['caravan'],
    birds: 'swallows',
  },
  delft: {
    ranges: [
      {
        ridge: r('flat', 5, 2, 111),
        color: BLUE_HILL,
        depth: 0.2,
        plants: { kind: 'willow', every: 30, size: 6 },
      },
    ],
    canals: true,
    ground: mix(P.green, P.saffron, 0.2),
    groundFar: mix(P.green, BLUE_HILL, 0.3),
    fieldStripes: [P.coral, P.saffron, P.creamLight, mix(P.coral, P.creamLight, 0.4)],
    framing: ['willow', 'poplar'],
    flowers: [P.coral, P.saffron, P.creamLight],
    landmarks: ['windmills'],
    birds: 'storks',
  },
  jaipur: {
    ranges: [
      { ridge: r('hills', 60, 2.2, 121), color: TERRACOTTA, depth: 0.1, beyondWater: true },
      {
        ridge: r('hills', 16, 2, 122),
        color: OLIVE,
        depth: 0.65,
        plants: { kind: 'palm', every: 26, size: 9 },
      },
    ],
    water: { depth: 26, color: LAKE },
    ground: mix(OCHRE, P.coral, 0.2),
    groundFar: mix(OCHRE, OLIVE, 0.4),
    framing: ['palm', 'plane'],
    flowers: [P.saffron, P.coral],
    landmarks: ['fortWall', 'waterPalace'],
    birds: 'swallows',
  },
  cairo: {
    ranges: [
      { ridge: r('dunes', 42, 1.4, 131), color: DUNE, depth: 0.05, beyondWater: true },
      {
        ridge: r('flat', 6, 1.4, 132),
        color: mix(P.green, P.saffron, 0.35),
        depth: 0.6,
        plants: { kind: 'palm', every: 11, size: 10 },
      },
    ],
    water: { depth: 18, color: NILE },
    dunes: true,
    ground: mix(DUNE, P.sand, 0.4),
    groundFar: mix(P.green, DUNE, 0.5),
    framing: ['palm', 'palm'],
    flowers: [P.saffron, P.creamLight],
    landmarks: ['feluccas'],
    birds: 'ibis',
  },
  isfahan: {
    ranges: [
      { ridge: r('peaks', 74, 1.6, 141), color: ROSE, depth: 0.05, texture: 'strata' },
      {
        ridge: r('hills', 22, 1.8, 142),
        color: OCHRE,
        depth: 0.5,
        plants: { kind: 'poplar', every: 10, size: 10 },
      },
    ],
    ground: mix(OCHRE, P.sand, 0.45),
    groundFar: mix(OCHRE, P.green, 0.3),
    framing: ['plane', 'cypress'],
    flowers: [P.coral, P.saffron],
    landmarks: ['pigeonTowers'],
    birds: 'swallows',
  },
  cusco: {
    ranges: [
      { ridge: r('peaks', 100, 1.8, 151), color: SLATE, depth: 0.02, snow: 0.68 },
      { ridge: r('peaks', 56, 2.4, 152), color: DEEP_GREEN, depth: 0.35, texture: 'terraces' },
      {
        ridge: r('hills', 24, 2, 153),
        color: OLIVE,
        depth: 0.7,
        plants: { kind: 'eucalyptus', every: 20, size: 12 },
      },
    ],
    ground: mix(GRASS, OLIVE, 0.4),
    groundFar: mix(DEEP_GREEN, GRASS, 0.4),
    framing: ['eucalyptus', 'eucalyptus'],
    flowers: [P.coral, P.saffron, P.creamLight],
    landmarks: ['hillChapel'],
    birds: 'condor',
  },
  ravenna: {
    // The flat Romagna plain: far Apennine foothills, the umbrella-pine forest, then fields.
    ranges: [
      { ridge: r('hills', 30, 1.4, 171), color: BLUE_HILL, depth: 0.08 },
      {
        ridge: r('hills', 12, 1.8, 172),
        color: DEEP_GREEN,
        depth: 0.5,
        plants: { kind: 'pine', every: 12, size: 8 },
      },
      { ridge: r('hills', 6, 2.2, 173), color: OLIVE, depth: 0.8, texture: 'fields' },
    ],
    ground: GRASS,
    groundFar: mix(GRASS, OLIVE, 0.4),
    framing: ['pine', 'cypress'],
    flowers: [P.coral, P.creamLight],
    landmarks: [],
    birds: 'swallows',
  },
  granada: {
    // The snows of the Sierra Nevada over the red Alhambra hill and its olive groves.
    ranges: [
      { ridge: r('peaks', 92, 1.6, 181), color: SLATE, depth: 0.03, snow: 0.62 },
      {
        ridge: r('hills', 36, 2.2, 182),
        color: TERRACOTTA,
        depth: 0.5,
        plants: { kind: 'olive', every: 13, size: 5 },
        texture: 'groves',
      },
    ],
    ground: mix(OCHRE, P.sand, 0.45),
    groundFar: mix(OCHRE, OLIVE, 0.35),
    framing: ['cypress', 'olive'],
    flowers: [P.coral, P.saffron, P.creamLight],
    landmarks: ['fortWall'],
    birds: 'swallows',
  },
  yogyakarta: {
    // Merapi smoking over the plain, rice terraces on its foot and coconut palms below.
    ranges: [
      {
        ridge: r('hills', 26, 1.4, 191),
        color: BLUE_HILL,
        depth: 0.05,
        cones: [{ at: 0.7, height: 92, width: 0.36, smoke: true }],
      },
      { ridge: r('hills', 22, 2.2, 192), color: DEEP_GREEN, depth: 0.45, texture: 'terraces' },
      {
        ridge: r('hills', 10, 2.4, 193),
        color: mix(GRASS, DEEP_GREEN, 0.3),
        depth: 0.75,
        plants: { kind: 'palm', every: 16, size: 11 },
      },
    ],
    ground: mix(GRASS, DEEP_GREEN, 0.15),
    groundFar: mix(DEEP_GREEN, GRASS, 0.4),
    framing: ['palm', 'palm'],
    flowers: [P.coral, P.saffron, P.creamLight],
    landmarks: ['temple'],
    birds: 'swallows',
  },
};

/** A soft lilac for jacaranda, mixed from the Iznik aubergine glaze. */
function lilac(): string {
  return mix('#74366a', P.cobalt, 0.25);
}
