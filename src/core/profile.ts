import type { BoosterKind } from './boosters';
import { BOOSTER_PRICES, PRODUCT_GRANTS, type ProductId } from './economy';
import { activeCity, CITY_IDS, reachedCities, type CityId } from './meta';
import type { SaveData } from './save';
import { bestRecord, type LevelRecord } from './score';
import type { TipId } from './tips';

export function isLevelCompleted(save: SaveData, levelNumber: number): boolean {
  return save.completedLevels.includes(levelNumber);
}

export function highestUnlockedLevel(save: SaveData, levelCount: number): number {
  if (save.devUnlockAll) return levelCount;
  let next = 1;
  while (next <= levelCount && save.completedLevels.includes(next)) next++;
  return Math.min(next, levelCount);
}

export function isLevelUnlocked(save: SaveData, levelNumber: number, levelCount: number): boolean {
  return levelNumber >= 1 && levelNumber <= highestUnlockedLevel(save, levelCount);
}

export function completeLevel(save: SaveData, levelNumber: number, reward: number): SaveData {
  const firstTime = !isLevelCompleted(save, levelNumber);
  return {
    ...save,
    completedLevels: firstTime
      ? [...save.completedLevels, levelNumber].sort((a, b) => a - b)
      : save.completedLevels,
    // Replays still pay, but less, so grinding an easy level is not the best strategy.
    coins: save.coins + (firstTime ? reward : Math.floor(reward / 4)),
  };
}

export function completeDaily(save: SaveData, dateKey: string, reward: number): SaveData {
  if (save.dailyCompleted.includes(dateKey)) return save;
  return {
    ...save,
    dailyCompleted: [...save.dailyCompleted, dateKey].sort(),
    coins: save.coins + reward,
  };
}

/** Saves a won run's score; `improved` says whether it beat the level's best score. */
export function recordLevelScore(
  save: SaveData,
  levelNumber: number,
  run: LevelRecord,
): { save: SaveData; improved: boolean; previous: LevelRecord | undefined } {
  const key = String(levelNumber);
  const previous = save.levelRecords[key];
  return {
    save: { ...save, levelRecords: { ...save.levelRecords, [key]: bestRecord(previous, run) } },
    improved: previous !== undefined && run.score > previous.score,
    previous,
  };
}

export function totalScore(save: SaveData): number {
  return Object.values(save.levelRecords).reduce((sum, record) => sum + record.score, 0);
}

export function totalStars(save: SaveData): number {
  return Object.values(save.levelRecords).reduce((sum, record) => sum + record.stars, 0);
}

export function recordAttempt(save: SaveData, levelId: string): SaveData {
  return { ...save, attempts: { ...save.attempts, [levelId]: (save.attempts[levelId] ?? 0) + 1 } };
}

export function takeBoosterFromInventory(save: SaveData, kind: BoosterKind): SaveData | null {
  const owned = save.boosters[kind];
  if (owned <= 0) return null;
  return { ...save, boosters: { ...save.boosters, [kind]: owned - 1 } };
}

export function payForBooster(save: SaveData, kind: BoosterKind): SaveData | null {
  const price = BOOSTER_PRICES[kind];
  if (save.coins < price) return null;
  return { ...save, coins: save.coins - price };
}

export function canBuyProduct(save: SaveData, product: ProductId): boolean {
  if (product === 'remove_ads') return !save.adsRemoved;
  if (product === 'starter_pack') return !save.starterPackOwned;
  return true;
}

export function grantProduct(save: SaveData, product: ProductId): SaveData {
  const grant = PRODUCT_GRANTS[product];
  const boosters = { ...save.boosters };
  for (const [kind, amount] of Object.entries(grant.boosters) as [BoosterKind, number][]) {
    boosters[kind] += amount;
  }
  return {
    ...save,
    coins: save.coins + grant.coins,
    boosters,
    adsRemoved: save.adsRemoved || grant.removesAds,
    starterPackOwned: save.starterPackOwned || product === 'starter_pack',
  };
}

/** Cities the player may pick as their home screen (and its music). */
export function homeCityChoices(save: SaveData): CityId[] {
  return save.devUnlockAll ? [...CITY_IDS] : reachedCities(save.completedLevels);
}

/** The chosen home city while it is still a valid choice, else the city being rebuilt. */
export function homeCity(save: SaveData): CityId {
  const chosen = save.homeCity;
  return chosen && homeCityChoices(save).includes(chosen)
    ? chosen
    : activeCity(save.completedLevels).city;
}

export function markTipsSeen(save: SaveData, tips: readonly TipId[]): SaveData {
  const fresh = tips.filter((tip) => !save.seenTips.includes(tip));
  if (fresh.length === 0) return save;
  return { ...save, seenTips: [...save.seenTips, ...fresh].sort() };
}
