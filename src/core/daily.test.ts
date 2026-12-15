import { describe, expect, it } from 'vitest';
import { dailyLevel, dateKey } from './daily';
import { prepareLevel, REVEAL_MODES, validateLevel } from './level';
import { solveLevel } from './solver';

describe('daily mosaic', () => {
  it('uses the local calendar date', () => {
    expect(dateKey(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05');
  });

  it('is the same level for the same date', () => {
    expect(dailyLevel('2026-12-15')).toEqual(dailyLevel('2026-12-15'));
    expect(dailyLevel('2026-12-15').mosaic).not.toEqual(dailyLevel('2026-12-16').mosaic);
  });

  it('is valid and winnable in both modes for a month of dates', () => {
    for (let day = 1; day <= 30; day++) {
      const key = `2027-01-${String(day).padStart(2, '0')}`;
      const level = dailyLevel(key);
      expect(validateLevel(level), key).toEqual([]);
      const prepared = prepareLevel(level);
      for (const mode of REVEAL_MODES) {
        expect(solveLevel(prepared, { mode }).status, `${key} ${mode}`).toBe('solved');
      }
    }
  });
});
