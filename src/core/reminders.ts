import { energyStatus } from './energy';
import { activeCity, type CityId } from './meta';
import { chestStatus } from './rewards';
import type { SaveData } from './save';

/** What a reminder is about; the text for each comes from the translations. */
export type ReminderKind = 'energy' | 'daily' | 'chest' | 'comeback';

export interface Reminder {
  /** Stable per kind, so planning again replaces rather than piles up. */
  readonly id: number;
  readonly kind: ReminderKind;
  readonly at: Date;
  /** The city whose mosaic is waiting, for the text. */
  readonly city: CityId;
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
  const city = activeCity(save.completedLevels).city;
  const reminders: Reminder[] = [];

  const { fullAt } = energyStatus(save, now.getTime());
  if (fullAt !== null) {
    reminders.push({
      id: REMINDER_IDS.energy,
      kind: 'energy',
      at: morningAfter(new Date(fullAt)),
      city,
    });
  }

  DAILY_DAYS.forEach((days, index) => {
    reminders.push({
      id: REMINDER_IDS.daily + index * 10,
      kind: 'daily',
      at: awake(new Date(now.getTime() + days * DAY_MS)),
      city,
    });
  });

  if (chestStatus(save).ready) {
    const at = new Date(now.getTime() + CHEST_DELAY_MS);
    if (at.getHours() >= QUIET_UNTIL && at.getHours() < QUIET_FROM) {
      reminders.push({ id: REMINDER_IDS.chest, kind: 'chest', at, city });
    }
  }

  COMEBACK_DAYS.forEach((days, index) => {
    reminders.push({
      id: REMINDER_IDS.comeback + index * 10,
      kind: 'comeback',
      at: eveningOf(now, days),
      city,
    });
  });
  return reminders;
}
