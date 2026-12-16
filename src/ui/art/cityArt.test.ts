import { describe, expect, it } from 'vitest';
import { CITY_IDS, PIECES_PER_CITY } from '../../core/meta';
import { cityArt } from './cityArt';

const none = Array.from({ length: PIECES_PER_CITY }, () => false);
const all = Array.from({ length: PIECES_PER_CITY }, () => true);

describe('city art', () => {
  it.each(CITY_IDS)('%s has one drawn piece per level of its chapter', (city) => {
    expect(cityArt(city, none).match(/class="piece /g)).toHaveLength(PIECES_PER_CITY);
    expect(cityArt(city, all).match(/class="piece /g)).toHaveLength(PIECES_PER_CITY);
  });

  it('lifts built pieces off the page and leaves unbuilt ones plain', () => {
    const markup = cityArt('troy', [true, false, ...none.slice(2)]);
    expect(markup.match(/class="piece open" filter="url\(#ca\d+-lift\)"/g)).toHaveLength(1);
    expect(markup).not.toMatch(/class="piece locked" filter/);
  });

  it('draws unbuilt silhouettes behind every built piece', () => {
    const markup = cityArt('troy', [false, true, ...all.slice(2)]);
    expect(markup.indexOf('piece locked')).toBeLessThan(markup.indexOf('piece open'));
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
