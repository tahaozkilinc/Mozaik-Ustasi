import { describe, expect, it } from 'vitest';
import { dateKey } from './daily';
import { planReminders } from './reminders';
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

  it("reminds of today's gift this evening while it waits, else of tomorrow's", () => {
    const afternoon = new Date(2026, 5, 10, 14, 0);
    const waiting = planReminders(player(), afternoon).find((r) => r.kind === 'gift');
    expect(waiting?.at).toEqual(new Date(2026, 5, 10, 19, 0));

    const claimed = player({ giftDay: 0, giftDate: dateKey(afternoon) });
    const tomorrow = planReminders(claimed, afternoon).find((r) => r.kind === 'gift');
    expect(tomorrow?.at).toEqual(new Date(2026, 5, 11, 19, 0));

    const late = planReminders(player(), new Date(2026, 5, 10, 22, 0)).find(
      (r) => r.kind === 'gift',
    );
    expect(late?.at).toEqual(new Date(2026, 5, 11, 19, 0));
  });

  it('never schedules at night and keeps ids stable', () => {
    for (let hour = 0; hour < 24; hour++) {
      const plan = planReminders(player(), new Date(2026, 5, 10, hour, 30));
      for (const reminder of plan) {
        expect(reminder.at.getHours()).toBeGreaterThanOrEqual(9);
        expect(reminder.at.getHours()).toBeLessThan(21);
      }
      expect(new Set(plan.map((r) => r.id)).size).toBe(plan.length);
    }
  });
});
