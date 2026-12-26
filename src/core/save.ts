import { BOOSTER_KINDS, type BoosterKind } from './boosters';
import { STARTING_BOOSTERS, STARTING_COINS } from './economy';
import { MAX_ENERGY } from './energy';
import { CITY_IDS, type CityId } from './meta';
import { MAX_STARS, type LevelRecord } from './score';
import { isTipId, type TipId } from './tips';

/** 2: three mosaics per stone piece (648 levels); 1 had two (432 levels). */
export const SAVE_VERSION = 2;
/**
 * Every launch the game opens at these levels: music low in the background, effects a little
 * above it. A slider moved during play holds until the game is closed; the on/off switches
 * are kept for good, so a player who wants silence keeps it.
 */
export const START_SOUND_VOLUME = 0.4;
export const START_MUSIC_VOLUME = 0.2;

/** The save with the volumes the game opens at. */
export function withStartVolumes(save: SaveData): SaveData {
  return {
    ...save,
    settings: {
      ...save.settings,
      soundVolume: START_SOUND_VOLUME,
      musicVolume: START_MUSIC_VOLUME,
    },
  };
}

/** A number in 0..1, or the fallback for anything else. */
function unit(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value))
    : fallback;
}

export interface Settings {
  readonly sound: boolean;
  readonly music: boolean;
  /** 0..1; the default leaves headroom so players can also turn sound up. */
  readonly soundVolume: number;
  readonly musicVolume: number;
  /** Screen shake on big moments (triples, combos, a full basket). */
  readonly shake: boolean;
  readonly haptics: boolean;
  readonly colorblind: boolean;
  /** The sky follows the local time: dawn, day, dusk and a starry night. Off keeps it day. */
  readonly skyClock: boolean;
  /** null follows the device language. */
  readonly language: string | null;
  /** Local reminders (daily gift, full chest, a nudge after quiet days); off until asked. */
  readonly reminders: boolean;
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
  /** Best score and stars per level number, kept on this device. */
  readonly levelRecords: Readonly<Record<string, LevelRecord>>;
  /** New levels won in a row; the next new level starts with free boosters. */
  readonly winStreak: number;
  /** Star chests opened so far; the next one fills from the stars beyond them. */
  readonly chestsOpened: number;
  /** Day (0-6) of the last daily gift claimed, and the date it was claimed on. */
  readonly giftDay: number;
  readonly giftDate: string | null;
  /** Cards already shown for special tiles and newly unlocked boosters. */
  readonly seenTips: readonly TipId[];
  /** The soft question about reminders was asked once; the answer lives in settings. */
  readonly remindersAsked: boolean;
  /** Energy points stored at `energyAt`; more come back with time (see energy.ts). */
  readonly energy: number;
  /** Start of the refill clock in ms since 1970; null while the bar is full. */
  readonly energyAt: number | null;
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
      soundVolume: START_SOUND_VOLUME,
      musicVolume: START_MUSIC_VOLUME,
      shake: true,
      haptics: true,
      colorblind: false,
      skyClock: true,
      language: null,
      reminders: false,
    },
    flagOverrides: {},
    devUnlockAll: false,
    adsRemoved: false,
    starterPackOwned: false,
    lastInterstitialLevel: null,
    attempts: {},
    homeCity: null,
    levelRecords: {},
    winStreak: 0,
    chestsOpened: 0,
    giftDay: -1,
    giftDate: null,
    seenTips: [],
    remindersAsked: false,
    energy: MAX_ENERGY,
    energyAt: null,
  };
}

type Loose = Record<string, unknown>;

const isObject = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const bool = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

const count = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;

/** A moment in ms since 1970, or null for anything else. */
const time = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : null;

const uniqueSorted = <T>(values: T[], compare: (a: T, b: T) => number): T[] =>
  [...new Set(values)].sort(compare);

/**
 * Accepts anything that came out of storage and returns a valid save. Unknown or broken
 * fields fall back to defaults one by one, so a single bad value never wipes progress.
 */
/**
 * The phone build ignores what only the developer menu or the stand-in store can set, so
 * editing the saved data cannot unlock every level or switch ads off. When real billing
 * arrives, "remove ads" must come back from the store's own receipts, not from here.
 */
export function lockDevState(save: SaveData): SaveData {
  return { ...save, devUnlockAll: false, flagOverrides: {}, adsRemoved: false };
}

/**
 * Version 1 numbered two mosaics per stone piece, 24 per city; version 2 has three, 36 per
 * city. A piece's first mosaic stays its first, its last stays its last, and a piece that
 * was finished is finished still, so nobody loses a building or a star in the update.
 */
const V1_PER_CITY = 24;
const V2_PER_CITY = 36;

function v1Place(n: number): { base: number; step: number } {
  const city = Math.floor((n - 1) / V1_PER_CITY);
  const inCity = (n - 1) % V1_PER_CITY;
  return { base: city * V2_PER_CITY + Math.floor(inCity / 2) * 3 + 1, step: inCity % 2 };
}

/** The new number of a version-1 level: first mosaics keep step 0, finishing ones go to 2. */
export function levelFromV1(n: number): number {
  const { base, step } = v1Place(n);
  return base + step * 2;
}

function levelsFromV1(levels: readonly number[]): number[] {
  const done = new Set(levels);
  return levels.flatMap((n) => {
    const { base, step } = v1Place(n);
    if (step === 0) return [base];
    // A finished piece: its new middle mosaic counts as done too.
    return done.has(n - 1) ? [base + 1, base + 2] : [base + 2];
  });
}

export function migrateSave(raw: unknown): SaveData {
  const defaults = createDefaultSave();
  if (!isObject(raw) || (raw.version !== 1 && raw.version !== SAVE_VERSION)) return defaults;
  const v1 = raw.version === 1;

  const stored = Array.isArray(raw.completedLevels)
    ? raw.completedLevels.filter((n): n is number => Number.isInteger(n) && (n as number) > 0)
    : [];
  const levels = v1 ? levelsFromV1(stored) : stored;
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
  const recordsRaw = isObject(raw.levelRecords) ? raw.levelRecords : {};
  const levelRecords = Object.fromEntries(
    Object.entries(recordsRaw).flatMap(([level, record]) => {
      if (!/^\d+$/.test(level) || !isObject(record)) return [];
      const score = count(record.score, -1);
      const stars = count(record.stars, -1);
      if (score < 0 || stars < 1 || stars > MAX_STARS) return [];
      return [[v1 ? String(levelFromV1(Number(level))) : level, { score, stars }]];
    }),
  );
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
      soundVolume: unit(settingsRaw.soundVolume, defaults.settings.soundVolume),
      musicVolume: unit(settingsRaw.musicVolume, defaults.settings.musicVolume),
      shake: bool(settingsRaw.shake, defaults.settings.shake),
      haptics: bool(settingsRaw.haptics, defaults.settings.haptics),
      colorblind: bool(settingsRaw.colorblind, defaults.settings.colorblind),
      skyClock: bool(settingsRaw.skyClock, defaults.settings.skyClock),
      reminders: bool(settingsRaw.reminders, defaults.settings.reminders),
      language: typeof settingsRaw.language === 'string' ? settingsRaw.language : null,
    },
    flagOverrides:
      typeof flagsRaw.orderedReveal === 'boolean' ? { orderedReveal: flagsRaw.orderedReveal } : {},
    devUnlockAll: bool(raw.devUnlockAll, false),
    adsRemoved: bool(raw.adsRemoved, false),
    starterPackOwned: bool(raw.starterPackOwned, false),
    lastInterstitialLevel:
      typeof raw.lastInterstitialLevel !== 'number'
        ? null
        : v1 && raw.lastInterstitialLevel >= 1
          ? levelFromV1(count(raw.lastInterstitialLevel, 1))
          : count(raw.lastInterstitialLevel, 0),
    attempts,
    homeCity: (CITY_IDS as readonly unknown[]).includes(raw.homeCity)
      ? (raw.homeCity as CityId)
      : null,
    levelRecords,
    winStreak: count(raw.winStreak, 0),
    chestsOpened: count(raw.chestsOpened, 0),
    giftDay: typeof raw.giftDay === 'number' && raw.giftDay >= 0 ? count(raw.giftDay, 0) % 7 : -1,
    giftDate:
      typeof raw.giftDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.giftDate)
        ? raw.giftDate
        : null,
    seenTips: Array.isArray(raw.seenTips)
      ? uniqueSorted(raw.seenTips.filter(isTipId), (a, b) => a.localeCompare(b))
      : [],
    remindersAsked: bool(raw.remindersAsked, false),
    energy: Math.min(MAX_ENERGY, count(raw.energy, MAX_ENERGY)),
    energyAt: time(raw.energyAt),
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
