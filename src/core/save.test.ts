import { describe, expect, it } from 'vitest';
import { createDefaultSave, MemorySaveStore, migrateSave, SAVE_VERSION } from './save';

describe('save migration', () => {
  it('round-trips through JSON unchanged', () => {
    const save = {
      ...createDefaultSave(),
      completedLevels: [1, 2, 3],
      dailyCompleted: ['2026-12-14'],
      coins: 420,
      flagOverrides: { orderedReveal: true },
    };
    expect(migrateSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it('falls back to defaults for garbage', () => {
    expect(migrateSave(null)).toEqual(createDefaultSave());
    expect(migrateSave('{"version":1')).toEqual(createDefaultSave());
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

  it('memory store keeps the last saved value', () => {
    const store = new MemorySaveStore();
    const next = { ...store.load(), coins: 1 };
    store.save(next);
    expect(store.load()).toBe(next);
  });
});
