import { describe, expect, it } from 'vitest';
import { INTRO_TIMING, introMarkup } from './intro';
import { TULIP } from './logoMosaic';
import { WORDMARK } from './wordmarkGlyphs';
import { introScore } from './introSound';

const delays = (markup: string, cls: string): number[] =>
  [...markup.matchAll(new RegExp(`class="${cls}" style="--d:(\\d+)ms`, 'g'))].map((m) =>
    Number(m[1]),
  );

describe('intro', () => {
  const markup = introMarkup();

  it('lays every tile of the tulip and every letter of the name', () => {
    expect(delays(markup, 'intro-tile')).toHaveLength(TULIP.length * TULIP[0]!.length);
    expect(delays(markup, 'intro-letter')).toHaveLength('MozaikMaster'.length);
    expect(WORDMARK.glyphs.map((g) => g.word)).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
  });

  it('finishes laying tiles and letters before the curtain lifts', () => {
    const lastTile = Math.max(...delays(markup, 'intro-tile')) + INTRO_TIMING.tile;
    const lastLetter = Math.max(...delays(markup, 'intro-letter')) + 540;
    expect(lastTile).toBeLessThan(INTRO_TIMING.leave);
    expect(lastLetter).toBeLessThan(INTRO_TIMING.leave);
  });

  it('keeps the whole intro short', () => {
    expect(INTRO_TIMING.leave + INTRO_TIMING.fade).toBeLessThanOrEqual(3200);
    expect(INTRO_TIMING.still + INTRO_TIMING.fade).toBeLessThanOrEqual(1800);
  });

  it('uses ids of its own so nothing on the page clashes with it', () => {
    const ids = [...markup.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => id.startsWith('intro-'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('intro sound', () => {
  const score = introScore();

  it('rings once per diagonal of tiles, in step with the tiles and rising', () => {
    const plucks = score.filter((n) => n.type === 'triangle' && n.duration < 0.3);
    expect(plucks).toHaveLength(TULIP.length * 2 - 1);
    for (let i = 1; i < plucks.length; i++) {
      expect(plucks[i]!.hz).toBeGreaterThan(plucks[i - 1]!.hz);
      expect(plucks[i]!.at - plucks[i - 1]!.at).toBeCloseTo(INTRO_TIMING.tileStep / 1000, 5);
    }
  });

  it('is over before the intro leaves, and never loud', () => {
    for (const note of score) {
      expect(note.at).toBeGreaterThanOrEqual(0);
      expect(note.at + note.duration).toBeLessThanOrEqual(
        (INTRO_TIMING.leave + INTRO_TIMING.fade) / 1000,
      );
      expect(note.peak).toBeLessThanOrEqual(0.2);
      expect(note.attack).toBeLessThan(note.duration);
    }
  });
});
