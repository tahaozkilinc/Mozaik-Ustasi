import { describe, expect, it } from 'vitest';
import { CITY_IDS } from '../../../core/meta';
import { LANDSCAPES } from './landscapes';
import { worldSvg } from './paint';
import { SKY_PHASES, skyFor, skyPhase } from './sky';

const HEX = /^#[0-9a-f]{6}$/i;

describe('skyPhase', () => {
  const at = (hour: number, minute = 0): Date => new Date(2026, 5, 1, hour, minute);
  it('follows the local hour through dawn, day, dusk and night', () => {
    expect(skyPhase(at(3))).toBe('night');
    expect(skyPhase(at(6))).toBe('dawn');
    expect(skyPhase(at(12))).toBe('day');
    expect(skyPhase(at(18, 30))).toBe('dusk');
    expect(skyPhase(at(22))).toBe('night');
  });
});

describe('worldSvg', () => {
  it('has a landscape for every city', () => {
    for (const city of CITY_IDS) expect(LANDSCAPES[city]).toBeDefined();
  });

  it.each(CITY_IDS)('paints %s in every phase and mode as well-formed SVG', (city) => {
    for (const phase of SKY_PHASES) {
      const sky = skyFor(city, phase);
      for (const color of [sky.top, sky.mid, sky.low, sky.haze, sky.sun])
        expect(color).toMatch(HEX);
      for (const mode of ['hero', 'game', 'backdrop'] as const) {
        const svg = worldSvg(city, {
          width: 900,
          height: 600,
          phase,
          mode,
          horizon: mode === 'backdrop' ? 400 : 480,
          unit: 1.2,
          lift: 1.4,
          avoid: mode === 'backdrop' ? [[250, 650]] : undefined,
        });
        expect(svg.startsWith('<svg')).toBe(true);
        expect(svg.endsWith('</svg>')).toBe(true);
        expect(svg).toContain(`data-phase="${phase}"`);
        expect(svg).not.toMatch(/NaN|undefined|Infinity/);
        // Every gradient, clip and mask it refers to is defined in the same picture.
        const used = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
        for (const id of used) expect(svg).toContain(`id="${id}"`);
      }
    }
  });

  it('paints the same picture for the same inputs, with ids unique on the page', () => {
    const options = {
      width: 400,
      height: 700,
      phase: 'day',
      mode: 'game',
      horizon: 520,
      unit: 1,
    } as const;
    const first = worldSvg('kyoto', options);
    const second = worldSvg('kyoto', options);
    // Ids differ so two worlds can share a page; everything else is the same.
    const plain = (svg: string): string => svg.replace(/\b(w|plant)\d+/g, '$1#');
    expect(first).not.toBe(second);
    expect(plain(first)).toBe(plain(second));
  });
});
