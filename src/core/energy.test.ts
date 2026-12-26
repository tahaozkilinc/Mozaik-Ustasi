import { describe, expect, it } from 'vitest';
import {
  buyEnergyRefill,
  ENERGY_REFILL_COINS,
  ENERGY_REFILL_MS,
  energyStatus,
  FREE_LEVELS,
  grantEnergy,
  levelCostsEnergy,
  MAX_ENERGY,
  settleEnergy,
  spendEnergy,
} from './energy';
import { createDefaultSave, migrateSave } from './save';

const T0 = Date.UTC(2026, 11, 24, 12, 0);
const minutes = (n: number): number => n * 60 * 1000;

describe('energy', () => {
  it('starts full and refills one point every twelve minutes, full within the hour', () => {
    expect(energyStatus(createDefaultSave(), T0)).toEqual({
      energy: MAX_ENERGY,
      nextAt: null,
      fullAt: null,
    });
    expect(ENERGY_REFILL_MS * MAX_ENERGY).toBeLessThanOrEqual(minutes(60));

    let save = createDefaultSave();
    for (let i = 0; i < MAX_ENERGY; i++) save = spendEnergy(save, T0);
    expect(energyStatus(save, T0)).toEqual({
      energy: 0,
      nextAt: T0 + ENERGY_REFILL_MS,
      fullAt: T0 + MAX_ENERGY * ENERGY_REFILL_MS,
    });
    expect(energyStatus(save, T0 + minutes(25)).energy).toBe(2);
    expect(energyStatus(save, T0 + minutes(60)).energy).toBe(MAX_ENERGY);
    expect(energyStatus(save, T0 + minutes(600)).energy).toBe(MAX_ENERGY);
  });

  it('cannot go below zero', () => {
    const empty = { ...createDefaultSave(), energy: 0, energyAt: T0 };
    expect(spendEnergy(empty, T0 + 1000)).toBe(empty);
  });

  it('keeps the time already counted towards the next point when one is spent', () => {
    const save = { ...createDefaultSave(), energy: 3, energyAt: T0 };
    const later = spendEnergy(save, T0 + minutes(10));
    expect(energyStatus(later, T0 + minutes(10))).toMatchObject({
      energy: 2,
      nextAt: T0 + ENERGY_REFILL_MS,
    });
  });

  it('gives nothing back and takes nothing away when the clock is set back', () => {
    const save = { ...createDefaultSave(), energy: 1, energyAt: T0 };
    const status = energyStatus(save, T0 - minutes(90));
    expect(status.energy).toBe(1);
    expect(status.nextAt).toBe(T0 - minutes(90) + ENERGY_REFILL_MS);
  });

  it('refills for coins only when there is something to refill and the coins are there', () => {
    const empty = { ...createDefaultSave(), coins: 500, energy: 0, energyAt: T0 };
    const refilled = buyEnergyRefill(empty, T0);
    expect(refilled.coins).toBe(500 - ENERGY_REFILL_COINS);
    expect(energyStatus(refilled, T0).energy).toBe(MAX_ENERGY);
    expect(buyEnergyRefill(refilled, T0)).toBe(refilled);
    const poor = { ...empty, coins: ENERGY_REFILL_COINS - 1 };
    expect(buyEnergyRefill(poor, T0)).toBe(poor);
  });

  it('leaves the first levels free', () => {
    const save = createDefaultSave();
    expect(levelCostsEnergy(save, 1)).toBe(false);
    expect(levelCostsEnergy(save, FREE_LEVELS)).toBe(false);
    expect(levelCostsEnergy(save, FREE_LEVELS + 1)).toBe(true);
  });

  it('settles points that came back into the save', () => {
    const save = { ...createDefaultSave(), energy: 1, energyAt: T0 };
    const settled = settleEnergy(save, T0 + minutes(30));
    expect(settled).toMatchObject({ energy: 3, energyAt: T0 + 2 * ENERGY_REFILL_MS });
    expect(settleEnergy(settled, T0 + minutes(30))).toBe(settled);
    expect(settleEnergy(save, T0 + minutes(90))).toMatchObject({
      energy: MAX_ENERGY,
      energyAt: null,
    });
  });

  it('survives a round trip through storage and repairs broken values', () => {
    const save = { ...createDefaultSave(), energy: 2, energyAt: T0 };
    expect(migrateSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
    const broken = migrateSave({ ...save, energy: 99, energyAt: 'soon' });
    expect(broken).toMatchObject({ energy: MAX_ENERGY, energyAt: null });
  });
});

describe('energy for a rewarded ad', () => {
  it('gives one point and keeps the time towards the next', () => {
    const empty = { ...createDefaultSave(), energy: 0, energyAt: T0 };
    const later = T0 + 5 * 60_000;
    const after = grantEnergy(empty, later);
    expect(energyStatus(after, later).energy).toBe(1);
    expect(energyStatus(after, T0 + ENERGY_REFILL_MS).energy).toBe(2);
  });

  it('does nothing to a full bar and stops the clock when it fills one', () => {
    const full = createDefaultSave();
    expect(grantEnergy(full, T0)).toEqual(settleEnergy(full, T0));
    const almost = { ...createDefaultSave(), energy: MAX_ENERGY - 1, energyAt: T0 };
    expect(grantEnergy(almost, T0 + 1000)).toMatchObject({ energy: MAX_ENERGY, energyAt: null });
  });
});
