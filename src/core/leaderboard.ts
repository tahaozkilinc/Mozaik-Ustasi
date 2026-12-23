import type { CityId } from './meta';

/**
 * The guild table. The game is offline, so the other names are made-up master craftspeople
 * from the game's cities, and the screen says so. Their totals are fixed: they stand for
 * how far and how well someone has played, so the player climbs past them by playing.
 * A platform leaderboard (Game Center, Play Games) could later replace this list.
 */
export interface Rival {
  readonly name: string;
  readonly city: CityId;
  /** Levels this master has finished. */
  readonly levels: number;
  /** Average best score per level. */
  readonly average: number;
}

export const RIVALS: readonly Rival[] = [
  { name: 'Kerem', city: 'troy', levels: 5, average: 1500 },
  { name: 'Elif', city: 'ephesus', levels: 11, average: 1750 },
  { name: 'Theo', city: 'byzantium', levels: 18, average: 1900 },
  { name: 'Ayşe', city: 'konya', levels: 27, average: 2100 },
  { name: 'Selim', city: 'ottoman', levels: 36, average: 2350 },
  { name: 'Youssef', city: 'fez', levels: 44, average: 2500 },
  { name: 'Inês', city: 'lisbon', levels: 52, average: 2650 },
  { name: 'Lupita', city: 'puebla', levels: 61, average: 2800 },
  { name: 'Haruki', city: 'kyoto', levels: 70, average: 2950 },
  { name: 'Gulnora', city: 'samarkand', levels: 79, average: 3100 },
  { name: 'Pieter', city: 'delft', levels: 88, average: 3200 },
  { name: 'Priya', city: 'jaipur', levels: 97, average: 3350 },
  { name: 'Amira', city: 'cairo', levels: 106, average: 3450 },
  { name: 'Darya', city: 'isfahan', levels: 115, average: 3550 },
  { name: 'Inti', city: 'cusco', levels: 124, average: 3650 },
  { name: 'Fatima', city: 'fez', levels: 133, average: 3750 },
  { name: 'Diego', city: 'puebla', levels: 142, average: 3850 },
  { name: 'Yumi', city: 'kyoto', levels: 151, average: 3950 },
  { name: 'Timur', city: 'samarkand', levels: 160, average: 4050 },
  { name: 'Arjun', city: 'jaipur', levels: 168, average: 4150 },
  { name: 'Kian', city: 'isfahan', levels: 175, average: 4250 },
  { name: 'Giulia', city: 'ravenna', levels: 196, average: 4500 },
  { name: 'Lucía', city: 'granada', levels: 214, average: 4600 },
  { name: 'Sekar', city: 'yogyakarta', levels: 232, average: 4700 },
  { name: 'Nakkaş Hasan', city: 'ottoman', levels: 250, average: 4850 },
];

export interface Standing {
  readonly rank: number;
  readonly name: string;
  readonly city: CityId | null;
  readonly score: number;
  readonly you: boolean;
}

export function rivalScore(rival: Rival): number {
  return rival.levels * rival.average;
}

/** Everyone, best first; the player wins ties so an equal score never reads as a loss. */
export function standings(playerScore: number, playerCity: CityId | null): Standing[] {
  const rows = [
    ...RIVALS.map((rival) => ({
      name: rival.name,
      city: rival.city,
      score: rivalScore(rival),
      you: false,
    })),
    { name: '', city: playerCity, score: playerScore, you: true },
  ];
  rows.sort((a, b) => b.score - a.score || Number(b.you) - Number(a.you));
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}
