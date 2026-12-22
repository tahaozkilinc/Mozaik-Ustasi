import { describe, expect, it } from 'vitest';
import { createDefaultSave, migrateSave, type SaveData } from './save';
import {
  breakStreak,
  CHEST_REWARDS,
  CHEST_STARS,
  chestStatus,
  claimGift,
  DAILY_GIFTS,
  giftStatus,
  openChest,
  streakAfterWin,
  streakBonus,
} from './rewards';

const withStars = (save: SaveData, levels: number, stars = 3): SaveData => ({
  ...save,
  levelRecords: Object.fromEntries(
    Array.from({ length: levels }, (_, i) => [String(i + 1), { score: 1000, stars }]),
  ),
});

describe("master's streak", () => {
  it('grows with each new level won and gives more free boosters, up to three steps', () => {
    expect(streakBonus(0)).toEqual({});
    expect(streakBonus(1)).toEqual({ undo: 1 });
    expect(streakBonus(2)).toEqual({ undo: 1, shuffle: 1 });
    expect(streakBonus(3)).toEqual({ undo: 1, shuffle: 1, extraSlot: 1 });
    expect(streakBonus(12)).toEqual(streakBonus(3));
  });

  it('counts only new levels, and breaks back to zero', () => {
    let save = createDefaultSave();
    save = streakAfterWin(save, true);
    save = streakAfterWin(save, true);
    expect(save.winStreak).toBe(2);
    expect(streakAfterWin(save, false).winStreak).toBe(2);
    expect(breakStreak(save).winStreak).toBe(0);
  });
});

describe('star chest', () => {
  it('fills from level stars and opens for the reward it showed', () => {
    const empty = chestStatus(createDefaultSave());
    expect(empty).toMatchObject({ stars: 0, needed: CHEST_STARS, ready: false });
    expect(openChest(createDefaultSave())).toBeNull();

    const full = withStars(createDefaultSave(), 10);
    const status = chestStatus(full);
    expect(status.ready).toBe(true);
    const opened = openChest(full)!;
    expect(opened.reward).toEqual(CHEST_REWARDS[0]);
    expect(opened.save.coins).toBe(full.coins + CHEST_REWARDS[0]!.coins);
    expect(opened.save.boosters.undo).toBe(full.boosters.undo + 1);
    // The next chest starts from zero and shows the next reward in the row.
    expect(chestStatus(opened.save)).toMatchObject({ stars: 0, ready: false });
    expect(chestStatus(opened.save).reward).toEqual(CHEST_REWARDS[1]);
  });
});

describe('daily gift', () => {
  it('walks the seven-day row on consecutive days and restarts after a missed day', () => {
    let save = createDefaultSave();
    const days = ['2026-12-20', '2026-12-21', '2026-12-22'];
    days.forEach((day, index) => {
      expect(giftStatus(save, day)).toMatchObject({ available: true, day: index });
      save = claimGift(save, day)!.save;
      expect(giftStatus(save, day).available).toBe(false);
      expect(claimGift(save, day)).toBeNull();
    });
    expect(save.coins).toBe(
      createDefaultSave().coins + DAILY_GIFTS.slice(0, 3).reduce((s, g) => s + g.coins, 0),
    );
    // 23 December skipped: the row starts again.
    expect(giftStatus(save, '2026-12-24')).toMatchObject({ available: true, day: 0 });
  });

  it('wraps after the seventh day, across month ends', () => {
    const save = { ...createDefaultSave(), giftDay: 6, giftDate: '2026-12-31' };
    expect(giftStatus(save, '2027-01-01')).toMatchObject({ available: true, day: 0 });
    const fifth = { ...createDefaultSave(), giftDay: 4, giftDate: '2027-02-28' };
    expect(giftStatus(fifth, '2027-03-01').day).toBe(5);
  });

  it('survives a broken save', () => {
    const save = migrateSave({
      ...createDefaultSave(),
      giftDay: 'x',
      giftDate: 'soon',
      winStreak: -3,
    });
    expect(save).toMatchObject({ giftDay: -1, giftDate: null, winStreak: 0, chestsOpened: 0 });
  });
});
