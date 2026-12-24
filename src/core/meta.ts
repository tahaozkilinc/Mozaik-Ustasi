export const CITY_IDS = [
  'troy',
  'ephesus',
  'byzantium',
  'konya',
  'ottoman',
  'fez',
  'lisbon',
  'puebla',
  'kyoto',
  'samarkand',
  'delft',
  'jaipur',
  'cairo',
  'isfahan',
  'cusco',
  'ravenna',
  'granada',
  'yogyakarta',
] as const;
export type CityId = (typeof CITY_IDS)[number];

export const PIECES_PER_CITY = 12;
/**
 * Each stone piece takes three mosaics: the first lays its foundation, the second raises
 * its walls, the third finishes it. (Up to version 1.0 it was two; see migrateSave.)
 */
export const LEVELS_PER_PIECE = 3;
export const LEVELS_PER_CITY = PIECES_PER_CITY * LEVELS_PER_PIECE;

/** The first level of the city at this index (0 is Troy). */
export function cityStartLevel(cityIndex: number): number {
  return cityIndex * LEVELS_PER_CITY + 1;
}

export interface CityProgress {
  readonly city: CityId;
  readonly firstLevel: number;
  /** Finished stone pieces, in level order within the city. */
  readonly pieces: readonly boolean[];
  /** Pieces whose foundation is laid (their first mosaic is done); finished ones included. */
  readonly started: readonly boolean[];
}

export interface LevelPlace {
  readonly city: CityId;
  readonly piece: number;
  /** 0: this mosaic lays the piece's foundation; LEVELS_PER_PIECE - 1: it finishes the piece. */
  readonly step: number;
}

export function cityOfLevel(levelNumber: number): LevelPlace | null {
  const index = Math.floor((levelNumber - 1) / LEVELS_PER_CITY);
  const city = CITY_IDS[index];
  if (!city || levelNumber < 1) return null;
  const inCity = (levelNumber - 1) % LEVELS_PER_CITY;
  return {
    city,
    piece: Math.floor(inCity / LEVELS_PER_PIECE),
    step: inCity % LEVELS_PER_PIECE,
  };
}

export function cityProgress(completedLevels: readonly number[]): CityProgress[] {
  const done = new Set(completedLevels);
  return CITY_IDS.map((city, index) => {
    const firstLevel = index * LEVELS_PER_CITY + 1;
    const first = (piece: number): number => firstLevel + piece * LEVELS_PER_PIECE;
    return {
      city,
      firstLevel,
      pieces: Array.from({ length: PIECES_PER_CITY }, (_, piece) =>
        Array.from({ length: LEVELS_PER_PIECE }, (__, step) => first(piece) + step).every((n) =>
          done.has(n),
        ),
      ),
      started: Array.from({ length: PIECES_PER_CITY }, (_, piece) => done.has(first(piece))),
    };
  });
}

/** The city being rebuilt: the first one with a missing piece, or the last when all are whole. */
export function activeCity(completedLevels: readonly number[]): CityProgress {
  const all = cityProgress(completedLevels);
  return all.find((c) => c.pieces.includes(false)) ?? (all[all.length - 1] as CityProgress);
}

export const COUNTRY_OF: Readonly<
  Record<
    CityId,
    | 'turkey'
    | 'morocco'
    | 'portugal'
    | 'mexico'
    | 'japan'
    | 'uzbekistan'
    | 'netherlands'
    | 'india'
    | 'egypt'
    | 'iran'
    | 'peru'
    | 'italy'
    | 'spain'
    | 'indonesia'
  >
> = {
  troy: 'turkey',
  ephesus: 'turkey',
  byzantium: 'turkey',
  konya: 'turkey',
  ottoman: 'turkey',
  fez: 'morocco',
  lisbon: 'portugal',
  puebla: 'mexico',
  kyoto: 'japan',
  samarkand: 'uzbekistan',
  delft: 'netherlands',
  jaipur: 'india',
  cairo: 'egypt',
  isfahan: 'iran',
  cusco: 'peru',
  ravenna: 'italy',
  granada: 'spain',
  yogyakarta: 'indonesia',
};

/** Cities the player has arrived in: every city up to and including the one being rebuilt. */
export function reachedCities(completedLevels: readonly number[]): CityId[] {
  const current = CITY_IDS.indexOf(activeCity(completedLevels).city);
  return CITY_IDS.slice(0, current + 1);
}
