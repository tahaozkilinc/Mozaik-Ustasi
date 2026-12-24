import { describe, expect, it } from 'vitest';
import { CITY_IDS } from '../../core/meta';
import { cityArt } from './cityArt';
import { archWindow, house, rect, tower } from './cityParts';
import { cityLights, openingsIn } from './cityLights';
import { PALETTE as P } from '../theme';

describe('city lamplight', () => {
  it('finds windows and doors but not masts or walls', () => {
    const markup =
      house(10, 100, 18, 16, P.coral) +
      tower(60, 90, 26, 66) +
      rect(100, 80, 2, 18, P.navy) +
      rect(0, 120, 300, 30, P.navy);
    const openings = openingsIn(markup);
    // The house door and the tower window; the thin mast and the big wall are left out.
    expect(openings).toHaveLength(2);
    expect(openings.map((o) => Math.round(o.w))).toEqual([5, 6]);
  });

  it('reads an arch window at its true size', () => {
    const [o] = openingsIn(archWindow(150, 124, 20, 34));
    expect(o).toMatchObject({ x: 150, y: 124, w: 20, h: 34 });
  });

  it('puts torches beside a gate on the ground', () => {
    const lights = cityLights([archWindow(150, 124, 20, 34)]);
    expect(lights.match(/class="torch"/g)).toHaveLength(2);
  });

  it('has nothing to light before anything is built', () => {
    expect(cityLights([])).toBe('');
  });

  it('lights windows in every finished city', () => {
    for (const city of CITY_IDS) {
      const svg = cityArt(
        city,
        Array.from({ length: 12 }, () => true),
      );
      expect(svg, city).toContain('class="city-lights"');
    }
  });
});
