import type { BoosterKind } from './boosters';
import type { DifficultyTier } from './level';

export const STARTING_COINS = 200;
export const DAILY_REWARD_COINS = 50;

export const LEVEL_REWARD_COINS: Record<DifficultyTier, number> = {
  easy: 15,
  normal: 20,
  hard: 35,
};

export const BOOSTER_PRICES: Record<BoosterKind, number> = {
  undo: 60,
  shuffle: 80,
  extraSlot: 120,
  masterHand: 150,
};

export const STARTING_BOOSTERS: Record<BoosterKind, number> = {
  undo: 2,
  shuffle: 1,
  extraSlot: 1,
  masterHand: 1,
};

export const PRODUCT_IDS = ['remove_ads', 'starter_pack', 'coins_small', 'coins_large'] as const;
export type ProductId = (typeof PRODUCT_IDS)[number];

/** Every product grants exactly what it says; there are no random rewards for money. */
export interface ProductGrant {
  readonly coins: number;
  readonly boosters: Partial<Record<BoosterKind, number>>;
  readonly removesAds: boolean;
  readonly oneTime: boolean;
}

export const PRODUCT_GRANTS: Record<ProductId, ProductGrant> = {
  remove_ads: { coins: 0, boosters: {}, removesAds: true, oneTime: true },
  starter_pack: {
    coins: 800,
    boosters: { undo: 3, shuffle: 3, extraSlot: 3, masterHand: 3 },
    removesAds: false,
    oneTime: true,
  },
  coins_small: { coins: 500, boosters: {}, removesAds: false, oneTime: false },
  coins_large: { coins: 1500, boosters: {}, removesAds: false, oneTime: false },
};
