import { describe, expect, it } from 'vitest';
import { createDefaultSave, levelFromV1, MemorySaveStore, migrateSave, SAVE_VERSION } from './save';

describe('save migration', () => {
  it('round-trips through JSON unchanged', () => {
    const save = {
      ...createDefaultSave(),
      completedLevels: [1, 2, 3],
      dailyCompleted: ['2026-12-14'],
      coins: 420,
      flagOverrides: { orderedReveal: true },
      homeCity: 'lisbon' as const,
    };
    expect(migrateSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it('upgrades saves from before music and home cities', () => {
    const old = migrateSave({
      version: SAVE_VERSION,
      completedLevels: [1, 2],
      settings: { sound: false, haptics: true, colorblind: false, language: 'tr' },
    });
    expect(old.settings.music).toBe(true);
    expect(old.settings.sound).toBe(false);
    expect(old.homeCity).toBeNull();
    expect(migrateSave({ version: SAVE_VERSION, homeCity: 'atlantis' }).homeCity).toBeNull();
  });

  it('moves version-1 progress (two mosaics a piece) onto three mosaics a piece', () => {
    const old = migrateSave({
      version: 1,
      // Troy pieces 0 and 1 finished, piece 2 started; Ephesus piece 0 finished.
      completedLevels: [1, 2, 3, 4, 5, 25, 26],
      levelRecords: { '2': { score: 900, stars: 3 }, '5': { score: 500, stars: 2 } },
      lastInterstitialLevel: 26,
    });
    expect(old.version).toBe(SAVE_VERSION);
    expect(old.completedLevels).toEqual([1, 2, 3, 4, 5, 6, 7, 37, 38, 39]);
    expect(old.levelRecords).toEqual({
      '3': { score: 900, stars: 3 },
      '7': { score: 500, stars: 2 },
    });
    expect(old.lastInterstitialLevel).toBe(39);
    expect(levelFromV1(432)).toBe(648);
  });

  it('falls back to defaults for garbage', () => {
    expect(migrateSave(null)).toEqual(createDefaultSave());
    expect(migrateSave('{"version":2')).toEqual(createDefaultSave());
    expect(migrateSave({ version: 99, coins: 5 })).toEqual(createDefaultSave());
  });

  it('repairs individual broken fields without losing the rest', () => {
    const repaired = migrateSave({
      version: SAVE_VERSION,
      completedLevels: [3, 1, 'x', 1, -2],
      coins: -50,
      boosters: { undo: 4, shuffle: 'lots' },
      settings: { sound: false, language: 7 },
      dailyCompleted: ['2026-01-01', 'yesterday'],
    });
    expect(repaired.completedLevels).toEqual([1, 3]);
    expect(repaired.coins).toBe(createDefaultSave().coins);
    expect(repaired.boosters.undo).toBe(4);
    expect(repaired.boosters.shuffle).toBe(createDefaultSave().boosters.shuffle);
    expect(repaired.settings.sound).toBe(false);
    expect(repaired.settings.language).toBeNull();
    expect(repaired.dailyCompleted).toEqual(['2026-01-01']);
  });

  it('keeps volumes in range and drops broken level records', () => {
    const save = migrateSave({
      ...createDefaultSave(),
      settings: { ...createDefaultSave().settings, soundVolume: 4, musicVolume: 0.25 },
      levelRecords: {
        '3': { score: 4200, stars: 3 },
        '4': { score: -1, stars: 2 },
        '5': { score: 100, stars: 9 },
        x: { score: 100, stars: 1 },
      },
    });
    expect(save.settings.soundVolume).toBe(1);
    expect(save.settings.musicVolume).toBe(0.25);
    expect(save.levelRecords).toEqual({ '3': { score: 4200, stars: 3 } });
    expect(migrateSave({ ...createDefaultSave(), levelRecords: undefined }).levelRecords).toEqual(
      {},
    );
  });

  it('memory store keeps the last saved value', () => {
    const store = new MemorySaveStore();
    const next = { ...store.load(), coins: 1 };
    store.save(next);
    expect(store.load()).toBe(next);
  });
});
