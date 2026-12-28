import { dateKey } from './daily';
import { energyStatus, MAX_ENERGY } from './energy';
import { activeCity, CITY_IDS, LEVELS_PER_CITY, type CityId } from './meta';
import { totalStars } from './profile';
import { chestStatus, DAILY_GIFTS, giftStatus } from './rewards';
import type { SaveData } from './save';

/** What a reminder is about. */
export type ReminderKind = 'energy' | 'daily' | 'chest' | 'comeback';

/**
 * Which words a reminder uses (translations `notify.<text>.title` and `.body`). Each one
 * is built on the player's own numbers, so it reads as news, not as a generic nudge.
 */
export type ReminderText =
  | 'energy'
  | 'daily.gift'
  | 'daily.almost'
  | 'daily.progress'
  | 'daily.city'
  | 'chest'
  | 'comeback.level'
  | 'comeback.week';

/** The numbers and names a reminder's words are filled with. */
export interface ReminderFacts {
  /** The city being rebuilt. */
  readonly city: CityId;
  /** The next level to play. */
  readonly level: number;
  /** Mosaics left in the city being rebuilt. */
  readonly left: number;
  /** Share of the city already rebuilt, 0-100. */
  readonly percent: number;
  /** Stars earned so far. */
  readonly stars: number;
  /** Levels finished, and how many there are. */
  readonly done: number;
  readonly total: number;
  /** Energy points when the bar is full. */
  readonly energy: number;
  /** Day of the seven-day gift row the reminder offers, 1-7. */
  readonly giftDay: number;
  readonly giftDays: number;
}

export interface Reminder {
  /** Stable per kind, so planning again replaces rather than piles up. */
  readonly id: number;
  readonly kind: ReminderKind;
  readonly text: ReminderText;
  readonly at: Date;
  readonly facts: ReminderFacts;
}

/** A city this close to done is named in the next day's reminder. */
const ALMOST_DONE = 6;
const TOTAL_LEVELS = CITY_IDS.length * LEVELS_PER_CITY;

/** The player's numbers as they leave; `giftDay` is filled per reminder. */
export function reminderFacts(save: SaveData, now: Date): ReminderFacts {
  const city = activeCity(save.completedLevels);
  const done = new Set(save.completedLevels);
  let inCity = 0;
  for (let n = city.firstLevel; n < city.firstLevel + LEVELS_PER_CITY; n++) {
    if (done.has(n)) inCity++;
  }
  let level = 1;
  while (done.has(level) && level < TOTAL_LEVELS) level++;
  return {
    city: city.city,
    level,
    left: LEVELS_PER_CITY - inCity,
    percent: Math.round((inCity / LEVELS_PER_CITY) * 100),
    stars: totalStars(save),
    done: done.size,
    total: TOTAL_LEVELS,
    energy: MAX_ENERGY,
    giftDay: giftStatus(save, dateKey(now)).day + 1,
    giftDays: DAILY_GIFTS.length,
  };
}

/** Reminders land between these hours; never at night or at dawn. */
const QUIET_UNTIL = 9;
const QUIET_FROM = 21;
const EVENING_HOUR = 19;
/** Every 24 hours after the player leaves, for the first days away. */
const DAILY_DAYS = [1, 2, 3] as const;
const COMEBACK_DAYS = [5, 7] as const;
/** A full chest is mentioned once, a little while after the player leaves. */
const CHEST_DELAY_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const REMINDER_IDS: Record<ReminderKind, number> = {
  chest: 102,
  comeback: 103,
  energy: 104,
  daily: 105,
};

function eveningOf(day: Date, addDays: number): Date {
  const at = new Date(day);
  at.setDate(at.getDate() + addDays);
  at.setHours(EVENING_HOUR, 0, 0, 0);
  return at;
}

/** Moves a moment out of the night: late ones come back earlier that evening, early ones wait for nine. */
function awake(at: Date): Date {
  const moved = new Date(at);
  if (moved.getHours() >= QUIET_FROM) moved.setHours(QUIET_FROM - 1, 30, 0, 0);
  else if (moved.getHours() < QUIET_UNTIL) moved.setHours(QUIET_UNTIL, 0, 0, 0);
  return moved;
}

/** A full bar is worth a word as soon as it is full, unless that is at night: then at nine. */
function morningAfter(at: Date): Date {
  if (at.getHours() < QUIET_UNTIL) return awake(at);
  if (at.getHours() < QUIET_FROM) return at;
  const next = new Date(at);
  next.setDate(next.getDate() + 1);
  next.setHours(QUIET_UNTIL, 0, 0, 0);
  return next;
}

/**
 * The reminders worth scheduling as the player leaves: energy full again, the next day's
 * gift and mosaic every 24 hours for the first days away, a full star chest left unopened,
 * and a gentle nudge after a quiet week. At most one of each, and none at all until the
 * player has said yes to reminders.
 */
export function planReminders(save: SaveData, now: Date): Reminder[] {
  if (!save.settings.reminders || save.completedLevels.length === 0) return [];
  const facts = reminderFacts(save, now);
  const reminders: Reminder[] = [];

  const { fullAt } = energyStatus(save, now.getTime());
  if (fullAt !== null) {
    reminders.push({
      id: REMINDER_IDS.energy,
      kind: 'energy',
      text: 'energy',
      at: morningAfter(new Date(fullAt)),
      facts,
    });
  }

  // Day 1: the gift row (or a city about to be finished); day 2: where they left off;
  // day 3: how much of the city stands. Each day says something new.
  const almost = facts.left > 0 && facts.left <= ALMOST_DONE;
  const dailyTexts: readonly ReminderText[] = [
    almost ? 'daily.almost' : 'daily.gift',
    'daily.progress',
    'daily.city',
  ];
  DAILY_DAYS.forEach((days, index) => {
    const at = awake(new Date(now.getTime() + days * DAY_MS));
    reminders.push({
      id: REMINDER_IDS.daily + index * 10,
      kind: 'daily',
      text: dailyTexts[index] ?? 'daily.gift',
      at,
      // The gift row goes on only if a gift is claimed every day: say which one is waiting.
      facts: { ...facts, giftDay: giftStatus(save, dateKey(at)).day + 1 },
    });
  });

  if (chestStatus(save).ready) {
    const at = new Date(now.getTime() + CHEST_DELAY_MS);
    if (at.getHours() >= QUIET_UNTIL && at.getHours() < QUIET_FROM) {
      reminders.push({ id: REMINDER_IDS.chest, kind: 'chest', text: 'chest', at, facts });
    }
  }

  const comebackTexts: readonly ReminderText[] = ['comeback.level', 'comeback.week'];
  COMEBACK_DAYS.forEach((days, index) => {
    reminders.push({
      id: REMINDER_IDS.comeback + index * 10,
      kind: 'comeback',
      text: comebackTexts[index] ?? 'comeback.level',
      at: eveningOf(now, days),
      facts,
    });
  });
  return reminders;
}
