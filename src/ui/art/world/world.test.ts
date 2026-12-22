import { describe, expect, it } from 'vitest';
import { CITY_IDS } from '../../../core/meta';
import { LANDSCAPES } from './landscapes';
import { worldSvg } from './paint';
import { moonAge, SKY_PHASES, skyAt, skyFor, skyPhase, sunPosition } from './sky';

const HEX = /^#[0-9a-f]{6}$/i;

describe('the sun and the moon', () => {
  const at = (month: number, hour: number, minute = 0): Date =>
    new Date(2026, month, 15, hour, minute);

  it('follows the local clock: night, dawn, day, dusk, night', () => {
    expect(skyPhase(at(5, 2))).toBe('night');
    expect(skyPhase(at(5, 13))).toBe('day');
    expect(skyPhase(at(5, 23))).toBe('night');
    // Somewhere between night and day, the sky passes through dawn, and later dusk.
    const phases = new Set<string>();
    for (let minute = 0; minute < 24 * 60; minute += 5) {
      phases.add(skyPhase(at(5, 0, minute)));
    }
    expect([...phases].sort()).toEqual(['dawn', 'day', 'dusk', 'night']);
  });

  it('keeps short winter days and long summer ones', () => {
    const daylight = (month: number): number => {
      let minutes = 0;
      for (let minute = 0; minute < 24 * 60; minute += 5) {
        if (sunPosition(at(month, 0, minute)).elevation > 0) minutes += 5;
      }
      return minutes / 60;
    };
    expect(daylight(11)).toBeGreaterThan(8.5);
    expect(daylight(11)).toBeLessThan(10);
    expect(daylight(5)).toBeGreaterThan(14);
    expect(daylight(5)).toBeLessThan(15.5);
  });

  it('moves the sun from the left at morning to the right in the evening', () => {
    const morning = skyAt('ottoman', at(5, 9));
    const noon = skyAt('ottoman', at(5, 13));
    const evening = skyAt('ottoman', at(5, 18));
    expect(morning.moon).toBe(false);
    expect(morning.sunAt.x).toBeLessThan(noon.sunAt.x);
    expect(noon.sunAt.x).toBeLessThan(evening.sunAt.x);
    expect(noon.sunAt.y).toBeLessThan(morning.sunAt.y);
    expect(noon.sunAt.y).toBeLessThan(evening.sunAt.y);
  });

  it('puts the moon up at night in its real phase', () => {
    const night = skyAt('kyoto', at(5, 1));
    expect(night.moon).toBe(true);
    expect(night.starlight).toBe(1);
    // 25 January 2024 was a full moon, 11 January a new one.
    expect(moonAge(new Date(Date.UTC(2024, 0, 25, 18)))).toBeCloseTo(0.5, 1);
    const young = moonAge(new Date(Date.UTC(2024, 0, 11, 12)));
    expect(Math.min(young, 1 - young)).toBeLessThan(0.03);
  });

  it('blends the light instead of jumping between phases', () => {
    const top = (minute: number): string => skyAt('troy', at(11, 0, minute)).top;
    const changes = new Set<string>();
    for (let minute = 16 * 60; minute < 19 * 60; minute += 10) changes.add(top(minute));
    // An evening has many shades, not four.
    expect(changes.size).toBeGreaterThan(8);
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
        const clock = worldSvg(city, {
          width: 600,
          height: 900,
          phase,
          at: new Date(2026, 2, 1, { dawn: 6, day: 12, dusk: 18, night: 23 }[phase], 30),
          mode,
          horizon: 600,
          unit: 1.4,
        });
        expect(clock).not.toMatch(/NaN|undefined|Infinity/);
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
