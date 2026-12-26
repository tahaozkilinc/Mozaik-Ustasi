import type { SaveData } from './save';

/**
 * Energy paces play: each campaign level started costs one point, and points come back on
 * their own, one every twelve minutes, so an empty bar is full again within the hour.
 * The first levels and the daily mosaic are free, so a new player is never stopped while
 * still learning, and the daily puzzle is always there to come back for.
 */
export const MAX_ENERGY = 5;
export const ENERGY_REFILL_MS = 12 * 60 * 1000;
/** Levels up to this one cost nothing: the tutorial run and the first steps in Troy. */
export const FREE_LEVELS = 10;
/** A full bar bought with coins earned in play; there is nothing to buy with money. */
export const ENERGY_REFILL_COINS = 100;

export interface EnergyStatus {
  readonly energy: number;
  /** When the next point comes back; null when the bar is full. */
  readonly nextAt: number | null;
  /** When the bar is full again; null when it already is. */
  readonly fullAt: number | null;
}

/**
 * The bar right now. `energyAt` anchors the refill clock: points come back every
 * ENERGY_REFILL_MS after it. A clock set back before the anchor gives nothing back rather
 * than taking anything away.
 */
export function energyStatus(save: SaveData, now: number): EnergyStatus {
  const anchor = save.energyAt;
  if (anchor === null || save.energy >= MAX_ENERGY) {
    return { energy: Math.min(save.energy, MAX_ENERGY), nextAt: null, fullAt: null };
  }
  const gained = Math.max(0, Math.floor((now - anchor) / ENERGY_REFILL_MS));
  const energy = Math.min(MAX_ENERGY, save.energy + gained);
  if (energy >= MAX_ENERGY) return { energy, nextAt: null, fullAt: null };
  const since = now < anchor ? now : anchor + gained * ENERGY_REFILL_MS;
  return {
    energy,
    nextAt: since + ENERGY_REFILL_MS,
    fullAt: since + (MAX_ENERGY - energy) * ENERGY_REFILL_MS,
  };
}

/** Whether starting this level costs a point. */
export function levelCostsEnergy(save: SaveData, levelNumber: number): boolean {
  return !save.devUnlockAll && levelNumber > FREE_LEVELS;
}

/**
 * One point spent. Time already counted towards the next point is kept, so starting a
 * level a minute before a point comes back does not reset the wait.
 */
export function spendEnergy(save: SaveData, now: number): SaveData {
  const status = energyStatus(save, now);
  if (status.energy <= 0) return save;
  const anchor = status.nextAt === null ? now : status.nextAt - ENERGY_REFILL_MS;
  return { ...save, energy: status.energy - 1, energyAt: anchor };
}

/** A full bar for coins; unchanged when the bar is full or the coins are short. */
export function buyEnergyRefill(save: SaveData, now: number): SaveData {
  if (energyStatus(save, now).energy >= MAX_ENERGY || save.coins < ENERGY_REFILL_COINS) return save;
  return { ...save, coins: save.coins - ENERGY_REFILL_COINS, energy: MAX_ENERGY, energyAt: null };
}

/**
 * One point for watching a rewarded ad. Time already counted towards the next point is
 * kept; at a full bar the clock stops.
 */
export function grantEnergy(save: SaveData, now: number): SaveData {
  const settled = settleEnergy(save, now);
  if (settled.energy >= MAX_ENERGY) return settled;
  const energy = settled.energy + 1;
  return energy >= MAX_ENERGY
    ? { ...settled, energy: MAX_ENERGY, energyAt: null }
    : { ...settled, energy };
}

/** Writes the points that came back into the save, so the stored bar stays small and true. */
export function settleEnergy(save: SaveData, now: number): SaveData {
  const status = energyStatus(save, now);
  if (status.nextAt === null) {
    return save.energy === MAX_ENERGY && save.energyAt === null
      ? save
      : { ...save, energy: MAX_ENERGY, energyAt: null };
  }
  const anchor = status.nextAt - ENERGY_REFILL_MS;
  return status.energy === save.energy && anchor === save.energyAt
    ? save
    : { ...save, energy: status.energy, energyAt: anchor };
}
