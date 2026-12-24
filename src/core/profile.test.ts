import { describe, expect, it } from 'vitest';
import { shouldShowInterstitial } from './adPolicy';
import { BOOSTER_PRICES } from './economy';
import {
  activeCity,
  CITY_IDS,
  cityOfLevel,
  cityProgress,
  cityStartLevel,
  COUNTRY_OF,
  reachedCities,
} from './meta';
import {
  canBuyProduct,
  completeDaily,
  completeLevel,
  grantProduct,
  highestUnlockedLevel,
  homeCity,
  homeCityChoices,
  isLevelUnlocked,
  payForBooster,
  takeBoosterFromInventory,
} from './profile';
import { createDefaultSave } from './save';

describe('progression', () => {
  it('unlocks the next level only after completing the previous one', () => {
    let save = createDefaultSave();
    expect(highestUnlockedLevel(save, 40)).toBe(1);
    save = completeLevel(save, 1, 20);
    expect(isLevelUnlocked(save, 2, 40)).toBe(true);
    expect(isLevelUnlocked(save, 3, 40)).toBe(false);
  });

  it('pays full reward once and a quarter on replays', () => {
    const start = createDefaultSave();
    const once = completeLevel(start, 1, 20);
    const twice = completeLevel(once, 1, 20);
    expect(once.coins - start.coins).toBe(20);
    expect(twice.coins - once.coins).toBe(5);
    expect(twice.completedLevels).toEqual([1]);
  });

  it('rewards a daily mosaic once per date', () => {
    const once = completeDaily(createDefaultSave(), '2026-12-15', 50);
    expect(completeDaily(once, '2026-12-15', 50)).toBe(once);
  });
});

describe('boosters and purchases', () => {
  it('spends inventory before coins', () => {
    const save = {
      ...createDefaultSave(),
      boosters: { undo: 1, shuffle: 0, extraSlot: 0, masterHand: 0 },
    };
    expect(takeBoosterFromInventory(save, 'undo')?.boosters.undo).toBe(0);
    expect(takeBoosterFromInventory(save, 'shuffle')).toBeNull();
  });

  it('refuses a booster the player cannot afford', () => {
    const poor = { ...createDefaultSave(), coins: BOOSTER_PRICES.masterHand - 1 };
    expect(payForBooster(poor, 'masterHand')).toBeNull();
    expect(payForBooster({ ...poor, coins: 1000 }, 'masterHand')?.coins).toBe(
      1000 - BOOSTER_PRICES.masterHand,
    );
  });

  it('grants one-time products once', () => {
    const bought = grantProduct(createDefaultSave(), 'starter_pack');
    expect(bought.starterPackOwned).toBe(true);
    expect(canBuyProduct(bought, 'starter_pack')).toBe(false);
    expect(bought.boosters.masterHand).toBe(createDefaultSave().boosters.masterHand + 3);
    const noAds = grantProduct(bought, 'remove_ads');
    expect(noAds.adsRemoved).toBe(true);
    expect(canBuyProduct(noAds, 'coins_small')).toBe(true);
  });
});

describe('cities', () => {
  it('maps 36 levels to each city, three per stone piece', () => {
    expect(cityOfLevel(1)).toEqual({ city: 'troy', piece: 0, step: 0 });
    expect(cityOfLevel(2)).toEqual({ city: 'troy', piece: 0, step: 1 });
    expect(cityOfLevel(3)).toEqual({ city: 'troy', piece: 0, step: 2 });
    expect(cityOfLevel(4)).toEqual({ city: 'troy', piece: 1, step: 0 });
    expect(cityOfLevel(36)).toEqual({ city: 'troy', piece: 11, step: 2 });
    expect(cityOfLevel(37)).toEqual({ city: 'ephesus', piece: 0, step: 0 });
    expect(cityOfLevel(180)).toEqual({ city: 'ottoman', piece: 11, step: 2 });
    expect(cityOfLevel(181)).toEqual({ city: 'fez', piece: 0, step: 0 });
    expect(cityOfLevel(325)).toEqual({ city: 'samarkand', piece: 0, step: 0 });
    expect(cityOfLevel(540)).toEqual({ city: 'cusco', piece: 11, step: 2 });
    expect(cityOfLevel(541)).toEqual({ city: 'ravenna', piece: 0, step: 0 });
    expect(cityOfLevel(648)).toEqual({ city: 'yogyakarta', piece: 11, step: 2 });
    expect(cityOfLevel(649)).toBeNull();
    expect(cityOfLevel(0)).toBeNull();
    expect(cityStartLevel(9)).toBe(325);
  });

  it('names a country for every city', () => {
    for (const city of CITY_IDS) expect(COUNTRY_OF[city]).toBeTruthy();
    expect(COUNTRY_OF.kyoto).toBe('japan');
  });

  it('offers reached cities as the home city and falls back when a choice is not allowed', () => {
    const fresh = createDefaultSave();
    expect(homeCityChoices(fresh)).toEqual(['troy']);
    expect(homeCity(fresh)).toBe('troy');
    expect(homeCity({ ...fresh, homeCity: 'kyoto' })).toBe('troy');

    const travelled = { ...fresh, completedLevels: Array.from({ length: 90 }, (_, i) => i + 1) };
    expect(reachedCities(travelled.completedLevels)).toEqual(['troy', 'ephesus', 'byzantium']);
    expect(homeCity(travelled)).toBe('byzantium');
    expect(homeCity({ ...travelled, homeCity: 'troy' })).toBe('troy');
    expect(homeCity({ ...fresh, devUnlockAll: true, homeCity: 'kyoto' })).toBe('kyoto');
  });

  it('lays a foundation with the first mosaic of a piece and finishes it with the last', () => {
    const progress = cityProgress([1, 2, 3, 4, 5, 37, 38, 39]);
    expect(progress[0]?.pieces.filter(Boolean)).toHaveLength(1);
    expect(progress[0]?.started.filter(Boolean)).toHaveLength(2);
    expect(progress[0]?.started[1]).toBe(true);
    expect(progress[0]?.pieces[1]).toBe(false);
    expect(progress[1]?.pieces[0]).toBe(true);
    expect(activeCity(Array.from({ length: 35 }, (_, i) => i + 1)).city).toBe('troy');
    expect(activeCity(Array.from({ length: 36 }, (_, i) => i + 1)).city).toBe('ephesus');
  });
});

describe('interstitial policy', () => {
  const base = { lastInterstitialLevel: null, adsRemoved: false, adReady: true };

  it('never shows during the first twenty levels', () => {
    for (let level = 1; level <= 20; level++) {
      expect(shouldShowInterstitial({ ...base, completedLevel: level })).toBe(false);
    }
    expect(shouldShowInterstitial({ ...base, completedLevel: 21 })).toBe(true);
  });

  it('waits at least three levels between interstitials', () => {
    expect(shouldShowInterstitial({ ...base, completedLevel: 23, lastInterstitialLevel: 21 })).toBe(
      false,
    );
    expect(shouldShowInterstitial({ ...base, completedLevel: 24, lastInterstitialLevel: 21 })).toBe(
      true,
    );
  });

  it('respects remove-ads and readiness', () => {
    expect(shouldShowInterstitial({ ...base, completedLevel: 30, adsRemoved: true })).toBe(false);
    expect(shouldShowInterstitial({ ...base, completedLevel: 30, adReady: false })).toBe(false);
  });
});
