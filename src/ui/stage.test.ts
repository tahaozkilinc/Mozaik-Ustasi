import { describe, expect, it } from 'vitest';
import {
  computeStage,
  PHONE_MAX_WIDTH,
  PHONE_MIN_HEIGHT,
  STAGE_HEIGHT,
  STAGE_MAX_WIDTH,
  STAGE_WIDTH,
} from './stage';

const SCREENS: Record<string, [number, number]> = {
  'iPhone SE': [375, 667],
  'small Android': [360, 640],
  'Pixel 7': [412, 915],
  'iPhone Pro Max': [430, 932],
  'Galaxy Fold cover': [344, 882],
  'iPad Slide Over': [320, 1000],
  'iPad mini': [744, 1133],
  'iPad Air': [820, 1180],
  'iPad Pro 13': [1032, 1376],
  'iPad Air landscape': [1180, 820],
  'iPad Pro 13 landscape': [1376, 1032],
  'Android tablet': [800, 1280],
  'Android tablet landscape': [1280, 800],
  'Fold open': [884, 1104],
  'Fold open landscape': [1104, 884],
  'split window': [500, 820],
  'short desktop window': [1000, 560],
  'phone in split screen': [412, 430],
};

describe('stage', () => {
  it('leaves phones at their own size', () => {
    for (const name of [
      'iPhone SE',
      'small Android',
      'Pixel 7',
      'iPhone Pro Max',
      'Galaxy Fold cover',
    ]) {
      const [w, h] = SCREENS[name]!;
      const stage = computeStage(w, h);
      expect(stage, name).toMatchObject({
        scale: 1,
        staged: false,
        width: Math.min(w, STAGE_WIDTH),
        height: h,
      });
    }
  });

  it('fits the column inside every wider window, filling its height', () => {
    for (const [name, [w, h]] of Object.entries(SCREENS)) {
      if (w < PHONE_MAX_WIDTH && h >= PHONE_MIN_HEIGHT) continue;
      const stage = computeStage(w, h);
      expect(stage.staged, name).toBe(true);
      expect(stage.width * stage.scale, name).toBeLessThanOrEqual(w + 0.5);
      expect(stage.height * stage.scale, name).toBeLessThanOrEqual(h + 0.5);
      expect(stage.height * stage.scale, name).toBeGreaterThan(h - stage.scale - 0.5);
      expect(stage.left, name).toBeGreaterThanOrEqual(0);
      expect(stage.top, name).toBeGreaterThanOrEqual(0);
      // Never squeezed below a phone's proportions.
      expect(stage.width, name).toBeGreaterThanOrEqual(STAGE_WIDTH);
      expect(stage.width, name).toBeLessThanOrEqual(STAGE_MAX_WIDTH);
      // Only a window too short for the smallest scale gets a shorter column.
      if (stage.scale > 0.6) expect(stage.height, name).toBeGreaterThanOrEqual(STAGE_HEIGHT - 1);
    }
  });

  it('scales tablets up so the game is as large as the screen allows', () => {
    expect(computeStage(820, 1180).scale).toBeCloseTo(1180 / STAGE_HEIGHT, 2);
    expect(computeStage(1180, 820).scale).toBeCloseTo(820 / STAGE_HEIGHT, 2);
    expect(computeStage(1032, 1376).scale).toBeGreaterThan(1.8);
  });

  it('fills an upright tablet edge to edge and centres the column on a wide one', () => {
    const upright = computeStage(820, 1180);
    expect(upright.width * upright.scale).toBeGreaterThan(820 - 2 * upright.scale);
    const wide = computeStage(1180, 820);
    expect(wide.width).toBe(STAGE_WIDTH);
    expect(wide.left).toBe(Math.round((1180 - STAGE_WIDTH * wide.scale) / 2));
  });

  it('shrinks the column for a short window, but not below readable', () => {
    const short = computeStage(1000, 560);
    expect(short.scale).toBeLessThan(1);
    expect(short.height).toBeGreaterThanOrEqual(STAGE_HEIGHT - 1);
    expect(computeStage(1200, 200).scale).toBe(0.6);
  });
});
