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
] as const;
export type CityId = (typeof CITY_IDS)[number];

export const PIECES_PER_CITY = 12;

export interface CityProgress {
  readonly city: CityId;
  readonly firstLevel: number;
  /** One stone piece per completed mosaic, in level order within the city. */
  readonly pieces: readonly boolean[];
}

export function cityOfLevel(levelNumber: number): { city: CityId; piece: number } | null {
  const index = Math.floor((levelNumber - 1) / PIECES_PER_CITY);
  const city = CITY_IDS[index];
  if (!city || levelNumber < 1) return null;
  return { city, piece: (levelNumber - 1) % PIECES_PER_CITY };
}

export function cityProgress(completedLevels: readonly number[]): CityProgress[] {
  const done = new Set(completedLevels);
  return CITY_IDS.map((city, index) => {
    const firstLevel = index * PIECES_PER_CITY + 1;
    return {
      city,
      firstLevel,
      pieces: Array.from({ length: PIECES_PER_CITY }, (_, piece) => done.has(firstLevel + piece)),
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
};

/** Cities the player has arrived in: every city up to and including the one being rebuilt. */
export function reachedCities(completedLevels: readonly number[]): CityId[] {
  const current = CITY_IDS.indexOf(activeCity(completedLevels).city);
  return CITY_IDS.slice(0, current + 1);
}
