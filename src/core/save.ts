import { BOOSTER_KINDS, type BoosterKind } from './boosters';
import { STARTING_BOOSTERS, STARTING_COINS } from './economy';
import { CITY_IDS, type CityId } from './meta';

export const SAVE_VERSION = 1;

export interface Settings {
  readonly sound: boolean;
  readonly music: boolean;
  /** Screen shake on big moments (triples, combos, a full basket). */
  readonly shake: boolean;
  readonly haptics: boolean;
  readonly colorblind: boolean;
  /** null follows the device language. */
  readonly language: string | null;
}

export interface FlagOverrides {
  readonly orderedReveal?: boolean;
}

export interface SaveData {
  readonly version: typeof SAVE_VERSION;
  readonly completedLevels: readonly number[];
  readonly dailyCompleted: readonly string[];
  readonly coins: number;
  readonly boosters: Readonly<Record<BoosterKind, number>>;
  readonly settings: Settings;
  readonly flagOverrides: FlagOverrides;
  readonly devUnlockAll: boolean;
  readonly adsRemoved: boolean;
  readonly starterPackOwned: boolean;
  readonly lastInterstitialLevel: number | null;
  readonly attempts: Readonly<Record<string, number>>;
  /** City shown (and heard) on the home screen; null follows the city being rebuilt. */
  readonly homeCity: CityId | null;
}

export interface SaveStore {
  load(): SaveData;
  save(data: SaveData): void;
}

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    completedLevels: [],
    dailyCompleted: [],
    coins: STARTING_COINS,
    boosters: { ...STARTING_BOOSTERS },
    settings: {
      sound: true,
      music: true,
      shake: true,
      haptics: true,
      colorblind: false,
      language: null,
    },
    flagOverrides: {},
    devUnlockAll: false,
    adsRemoved: false,
    starterPackOwned: false,
    lastInterstitialLevel: null,
    attempts: {},
    homeCity: null,
  };
}

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const bool = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

const count = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;

const uniqueSorted = <T>(values: T[], compare: (a: T, b: T) => number): T[] =>
  [...new Set(values)].sort(compare);

/**
 * Accepts anything that came out of storage and returns a valid save. Unknown or broken
 * fields fall back to defaults one by one, so a single bad value never wipes progress.
 */
export function migrateSave(raw: unknown): SaveData {
  const defaults = createDefaultSave();
  if (!isObject(raw) || raw.version !== SAVE_VERSION) return defaults;

  const levels = Array.isArray(raw.completedLevels)
    ? raw.completedLevels.filter((n): n is number => Number.isInteger(n) && (n as number) > 0)
    : [];
  const dailies = Array.isArray(raw.dailyCompleted)
    ? raw.dailyCompleted.filter(
        (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d),
      )
    : [];
  const boostersRaw = isObject(raw.boosters) ? raw.boosters : {};
  const settingsRaw = isObject(raw.settings) ? raw.settings : {};
  const flagsRaw = isObject(raw.flagOverrides) ? raw.flagOverrides : {};
  const attemptsRaw = isObject(raw.attempts) ? raw.attempts : {};

  const boosters = Object.fromEntries(
    BOOSTER_KINDS.map((kind) => [kind, count(boostersRaw[kind], defaults.boosters[kind])]),
  ) as Record<BoosterKind, number>;
  const attempts = Object.fromEntries(
    Object.entries(attemptsRaw).flatMap(([id, n]) =>
      count(n, -1) >= 0 ? [[id, count(n, 0)]] : [],
    ),
  );

  return {
    version: SAVE_VERSION,
    completedLevels: uniqueSorted(levels, (a, b) => a - b),
    dailyCompleted: uniqueSorted(dailies, (a, b) => a.localeCompare(b)),
    coins: count(raw.coins, defaults.coins),
    boosters,
    settings: {
      sound: bool(settingsRaw.sound, defaults.settings.sound),
      music: bool(settingsRaw.music, defaults.settings.music),
      shake: bool(settingsRaw.shake, defaults.settings.shake),
      haptics: bool(settingsRaw.haptics, defaults.settings.haptics),
      colorblind: bool(settingsRaw.colorblind, defaults.settings.colorblind),
      language: typeof settingsRaw.language === 'string' ? settingsRaw.language : null,
    },
    flagOverrides:
      typeof flagsRaw.orderedReveal === 'boolean' ? { orderedReveal: flagsRaw.orderedReveal } : {},
    devUnlockAll: bool(raw.devUnlockAll, false),
    adsRemoved: bool(raw.adsRemoved, false),
    starterPackOwned: bool(raw.starterPackOwned, false),
    lastInterstitialLevel:
      typeof raw.lastInterstitialLevel === 'number' ? count(raw.lastInterstitialLevel, 0) : null,
    attempts,
    homeCity: (CITY_IDS as readonly unknown[]).includes(raw.homeCity)
      ? (raw.homeCity as CityId)
      : null,
  };
}

/** In-memory store for tests and as a fallback when storage is unavailable. */
export class MemorySaveStore implements SaveStore {
  private data: SaveData;

  constructor(initial: SaveData = createDefaultSave()) {
    this.data = initial;
  }

  load(): SaveData {
    return this.data;
  }

  save(data: SaveData): void {
    this.data = data;
  }
}
