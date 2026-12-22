import type { BoosterKind } from './boosters';
import type { SaveData } from './save';
import { totalStars } from './profile';

/**
 * Three loops that bring a player back, all with rewards known in advance (no chance):
 *
 * - The master's streak: each level won in a row at the frontier of the campaign raises
 *   it, and the next new level starts with free boosters for that level only. Failing a
 *   level, or leaving it after a move, breaks the streak.
 * - The star chest: stars from levels fill it; full, it opens for a fixed reward.
 * - The daily gift: one gift per calendar day; coming back every day walks a seven-day
 *   row of growing gifts, and a missed day starts the row again.
 */
export interface Reward {
  readonly coins: number;
  readonly boosters: Partial<Record<BoosterKind, number>>;
}

// ---- master's streak --------------------------------------------------------------

export const MAX_STREAK_TIER = 3;

/** Free boosters for the next new level, by streak; they last for that level only. */
export function streakBonus(streak: number): Partial<Record<BoosterKind, number>> {
  const tier = Math.min(MAX_STREAK_TIER, Math.max(0, streak));
  if (tier >= 3) return { undo: 1, shuffle: 1, extraSlot: 1 };
  if (tier === 2) return { undo: 1, shuffle: 1 };
  if (tier === 1) return { undo: 1 };
  return {};
}

/** A won level adds to the streak only when it was new; replays neither add nor break. */
export function streakAfterWin(save: SaveData, wasNew: boolean): SaveData {
  return wasNew ? { ...save, winStreak: save.winStreak + 1 } : save;
}

export function breakStreak(save: SaveData): SaveData {
  return save.winStreak === 0 ? save : { ...save, winStreak: 0 };
}

// ---- star chest ------------------------------------------------------------------

export const CHEST_STARS = 30;

/** The chests open in this order and then repeat; each one shows what it holds. */
export const CHEST_REWARDS: readonly Reward[] = [
  { coins: 100, boosters: { undo: 1, shuffle: 1 } },
  { coins: 120, boosters: { extraSlot: 1 } },
  { coins: 150, boosters: { masterHand: 1 } },
  { coins: 200, boosters: { undo: 1, extraSlot: 1 } },
];

export interface ChestStatus {
  /** Stars towards the next chest, capped at CHEST_STARS. */
  readonly stars: number;
  readonly needed: number;
  readonly ready: boolean;
  readonly reward: Reward;
}

export function chestStatus(save: SaveData): ChestStatus {
  const toward = totalStars(save) - save.chestsOpened * CHEST_STARS;
  return {
    stars: Math.max(0, Math.min(CHEST_STARS, toward)),
    needed: CHEST_STARS,
    ready: toward >= CHEST_STARS,
    reward: CHEST_REWARDS[save.chestsOpened % CHEST_REWARDS.length] as Reward,
  };
}

export function openChest(save: SaveData): { save: SaveData; reward: Reward } | null {
  const status = chestStatus(save);
  if (!status.ready) return null;
  return {
    save: grantReward({ ...save, chestsOpened: save.chestsOpened + 1 }, status.reward),
    reward: status.reward,
  };
}

// ---- daily gift ------------------------------------------------------------------

export const DAILY_GIFTS: readonly Reward[] = [
  { coins: 30, boosters: {} },
  { coins: 40, boosters: { undo: 1 } },
  { coins: 50, boosters: {} },
  { coins: 60, boosters: { shuffle: 1 } },
  { coins: 70, boosters: {} },
  { coins: 80, boosters: { extraSlot: 1 } },
  { coins: 150, boosters: { masterHand: 1, undo: 1 } },
];

const MS_PER_DAY = 86_400_000;

function previousDay(key: string): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) - MS_PER_DAY).toISOString().slice(0, 10);
}

export interface GiftStatus {
  readonly available: boolean;
  /** 0-based day in the seven-day row: the gift to claim now, or the one claimed today. */
  readonly day: number;
  readonly reward: Reward;
}

export function giftStatus(save: SaveData, today: string): GiftStatus {
  if (save.giftDate === today) {
    const day = Math.max(0, save.giftDay);
    return { available: false, day, reward: DAILY_GIFTS[day] as Reward };
  }
  const continues = save.giftDate !== null && save.giftDate === previousDay(today);
  const day = continues ? (save.giftDay + 1) % DAILY_GIFTS.length : 0;
  return { available: true, day, reward: DAILY_GIFTS[day] as Reward };
}

export function claimGift(
  save: SaveData,
  today: string,
): { save: SaveData; reward: Reward } | null {
  const status = giftStatus(save, today);
  if (!status.available) return null;
  return {
    save: grantReward({ ...save, giftDay: status.day, giftDate: today }, status.reward),
    reward: status.reward,
  };
}

// ---- shared ----------------------------------------------------------------------

export function grantReward(save: SaveData, reward: Reward): SaveData {
  const boosters = { ...save.boosters };
  for (const [kind, amount] of Object.entries(reward.boosters) as [BoosterKind, number][]) {
    boosters[kind] += amount;
  }
  return { ...save, coins: save.coins + reward.coins, boosters };
}
