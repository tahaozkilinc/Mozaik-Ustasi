import { dateKey } from './daily';
import { activeCity, type CityId } from './meta';
import { chestStatus, giftStatus } from './rewards';
import type { SaveData } from './save';

/** What a reminder is about; the text for each comes from the translations. */
export type ReminderKind = 'gift' | 'chest' | 'comeback';

export interface Reminder {
  /** Stable per kind, so planning again replaces rather than piles up. */
  readonly id: number;
  readonly kind: ReminderKind;
  readonly at: Date;
  /** The city whose mosaic is waiting, for the comeback text. */
  readonly city: CityId;
}

/** Evening, when a casual game fits the day; never at night. */
const EVENING_HOUR = 19;
const COMEBACK_DAYS = [3, 7] as const;
/** A full chest is mentioned once, a little while after the player leaves. */
const CHEST_DELAY_MS = 3 * 60 * 60 * 1000;
const REMINDER_IDS: Record<ReminderKind, number> = { gift: 101, chest: 102, comeback: 103 };

function eveningOf(day: Date, addDays: number): Date {
  const at = new Date(day);
  at.setDate(at.getDate() + addDays);
  at.setHours(EVENING_HOUR, 0, 0, 0);
  return at;
}

/**
 * The reminders worth scheduling as the player leaves: the next daily gift, a full star
 * chest left unopened, and a gentle nudge after a few quiet days. At most one of each, and
 * none at all until the player has said yes to reminders.
 */
export function planReminders(save: SaveData, now: Date): Reminder[] {
  if (!save.settings.reminders || save.completedLevels.length === 0) return [];
  const city = activeCity(save.completedLevels).city;
  const reminders: Reminder[] = [];

  // Today's gift if it is still waiting and the evening is ahead, else tomorrow's.
  const todayOpen = giftStatus(save, dateKey(now)).available;
  const tonight = eveningOf(now, 0);
  const giftAt = todayOpen && tonight > now ? tonight : eveningOf(now, 1);
  reminders.push({ id: REMINDER_IDS.gift, kind: 'gift', at: giftAt, city });

  if (chestStatus(save).ready) {
    const at = new Date(now.getTime() + CHEST_DELAY_MS);
    if (at.getHours() >= 9 && at.getHours() < 21) {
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
