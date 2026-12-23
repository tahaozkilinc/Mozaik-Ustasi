import { describe, expect, it } from 'vitest';
import { CITY_IDS, PIECES_PER_CITY } from '../../core/meta';
import { heroWalker } from '../../scenes/home/heroSky';
import { cityArt } from './cityArt';
import { CITY_WALKS } from './cityLife';

const none = Array.from({ length: PIECES_PER_CITY }, () => false);
const all = Array.from({ length: PIECES_PER_CITY }, () => true);

describe('city art', () => {
  it.each(CITY_IDS)('%s has one drawn piece per level of its chapter', (city) => {
    expect(cityArt(city, none).match(/class="piece /g)).toHaveLength(PIECES_PER_CITY);
    expect(cityArt(city, all).match(/class="piece /g)).toHaveLength(PIECES_PER_CITY);
  });

  it('lifts built pieces off the page and draws unbuilt ones as a plan', () => {
    const markup = cityArt('troy', [true, false, ...none.slice(2)]);
    expect(markup.match(/class="piece open" filter="url\(#ca\d+-lift\)"/g)).toHaveLength(1);
    expect(markup).not.toMatch(/class="piece locked" filter="url\(#ca\d+-lift\)"/);
    expect(markup.match(/class="piece (locked|next)" filter="url\(#ca\d+-plan\)"/g)).toHaveLength(
      PIECES_PER_CITY - 1,
    );
  });

  it('draws unbuilt silhouettes behind every built piece', () => {
    const markup = cityArt('troy', [false, true, ...all.slice(2)]);
    expect(markup.indexOf('piece locked')).toBeLessThan(markup.indexOf('piece open'));
  });

  it('shows only the next piece to build when asked, so a city in progress looks whole', () => {
    const half = all.map((_, i) => i < 5);
    const markup = cityArt('troy', half, { locked: 'next' });
    expect(markup.match(/class="piece next"/g)).toHaveLength(1);
    expect(markup.match(/class="piece open"/g)).toHaveLength(5);
    expect(markup).not.toContain('piece locked');
    expect(cityArt('troy', all, { locked: 'next' })).not.toContain('piece next');
  });

  it('leaves sun and clouds to the page when it draws its own sky', () => {
    expect(cityArt('fez', all)).toContain('r="18"');
    expect(cityArt('fez', all, { celestial: false })).not.toContain('r="18"');
  });

  it('dresses stone in masonry and water in ripples', () => {
    expect(cityArt('troy', all)).toMatch(/fill="url\(#ca\d+-stone\)"/);
    expect(cityArt('ottoman', all)).toMatch(/fill="url\(#ca\d+-water\)"/);
  });

  it('keeps pattern and filter ids unique when several scenes share a page', () => {
    const ids = (markup: string): string[] =>
      [...markup.matchAll(/id="(ca\d+)-lift"/g)].map((m) => m[1]!);
    expect(ids(cityArt('fez', all))).not.toEqual(ids(cityArt('fez', all)));
  });
});

describe('city life', () => {
  it.each(CITY_IDS)('%s sends someone out of a built gate and keeps them in the scene', (city) => {
    const walk = CITY_WALKS[city];
    expect(walk.piece).toBeGreaterThanOrEqual(0);
    expect(walk.piece).toBeLessThan(PIECES_PER_CITY);
    for (const f of [0, 1]) {
      const x = walk.x + walk.dx * f;
      const y = walk.y + walk.dy * f;
      expect(x).toBeGreaterThan(8);
      expect(x).toBeLessThan(312);
      expect(y).toBeGreaterThan(120);
      expect(y).toBeLessThanOrEqual(190);
    }
    const gateOnly = none.map((_, i) => i === walk.piece);
    expect(heroWalker(city, none)).toBe('');
    expect(heroWalker(city, gateOnly)).toContain('hero-walker');
  });
});
