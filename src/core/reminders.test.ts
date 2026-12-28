import { describe, expect, it } from 'vitest';
import { ENERGY_REFILL_MS } from './energy';
import { LEVELS_PER_CITY } from './meta';
import { planReminders, reminderFacts } from './reminders';
import { createDefaultSave, type SaveData } from './save';

const player = (change: Partial<SaveData> = {}): SaveData => {
  const base = createDefaultSave();
  return {
    ...base,
    completedLevels: [1, 2, 3, 4, 5],
    settings: { ...base.settings, reminders: true },
    ...change,
  };
};

describe('reminders', () => {
  it('plans nothing until the player has said yes', () => {
    const save = player();
    expect(
      planReminders({ ...save, settings: { ...save.settings, reminders: false } }, new Date()),
    ).toEqual([]);
  });

  it('calls the player back every 24 hours for the first three days away', () => {
    const afternoon = new Date(2026, 5, 10, 14, 0);
    const daily = planReminders(player(), afternoon).filter((r) => r.kind === 'daily');
    expect(daily.map((r) => r.at)).toEqual([
      new Date(2026, 5, 11, 14, 0),
      new Date(2026, 5, 12, 14, 0),
      new Date(2026, 5, 13, 14, 0),
    ]);
    // Left late at night: the next day's note comes that evening, not at midnight.
    const late = planReminders(player(), new Date(2026, 5, 10, 23, 15)).find(
      (r) => r.kind === 'daily',
    );
    expect(late?.at).toEqual(new Date(2026, 5, 11, 20, 30));
  });

  it('says when the energy bar is full again, and stays quiet while it is full', () => {
    const now = new Date(2026, 5, 10, 14, 0);
    const full = planReminders(player(), now);
    expect(full.some((r) => r.kind === 'energy')).toBe(false);

    const spent = player({ energy: 2, energyAt: now.getTime() });
    const energy = planReminders(spent, now).find((r) => r.kind === 'energy');
    expect(energy?.at).toEqual(new Date(now.getTime() + 3 * ENERGY_REFILL_MS));

    // Full at 21:24 is night: the note waits for nine the next morning.
    const evening = new Date(2026, 5, 10, 20, 48);
    const night = planReminders(player({ energy: 2, energyAt: evening.getTime() }), evening).find(
      (r) => r.kind === 'energy',
    );
    expect(night?.at).toEqual(new Date(2026, 5, 11, 9, 0));
  });

  it('never schedules at night and keeps ids stable', () => {
    for (let hour = 0; hour < 24; hour++) {
      const now = new Date(2026, 5, 10, hour, 30);
      const plan = planReminders(player({ energy: 0, energyAt: now.getTime() }), now);
      for (const reminder of plan) {
        expect(reminder.at.getHours()).toBeGreaterThanOrEqual(9);
        expect(reminder.at.getHours()).toBeLessThan(21);
      }
      expect(new Set(plan.map((r) => r.id)).size).toBe(plan.length);
    }
  });

  it("fills each reminder with the player's own numbers", () => {
    const now = new Date(2026, 5, 10, 14, 0);
    const facts = reminderFacts(player(), now);
    expect(facts.level).toBe(6);
    expect(facts.left).toBe(LEVELS_PER_CITY - 5);
    expect(facts.percent).toBe(Math.round((5 / LEVELS_PER_CITY) * 100));
    expect(facts.done).toBe(5);
    expect(facts.energy).toBe(5);

    // Each daily note says something new: the gift row, where they left off, the city.
    const plan = planReminders(player({ energy: 1, energyAt: now.getTime() }), now);
    expect(plan.filter((r) => r.kind === 'daily').map((r) => r.text)).toEqual([
      'daily.gift',
      'daily.progress',
      'daily.city',
    ]);
    expect(plan.find((r) => r.kind === 'energy')?.text).toBe('energy');
    expect(plan.filter((r) => r.kind === 'comeback').map((r) => r.text)).toEqual([
      'comeback.level',
      'comeback.week',
    ]);
  });

  it('names the gift day that will be waiting, and a city close to done', () => {
    const now = new Date(2026, 5, 10, 14, 0);
    // Gift claimed today on day 3 of the row: tomorrow's note offers day 4.
    const claimed = player({ giftDate: '2026-06-10', giftDay: 2 });
    const tomorrow = planReminders(claimed, now).find((r) => r.kind === 'daily');
    expect(tomorrow?.facts.giftDay).toBe(4);

    const nearly = Array.from({ length: LEVELS_PER_CITY - 3 }, (_, i) => i + 1);
    const almost = planReminders(player({ completedLevels: nearly }), now).find(
      (r) => r.kind === 'daily',
    );
    expect(almost?.text).toBe('daily.almost');
    expect(almost?.facts.left).toBe(3);
  });
});
