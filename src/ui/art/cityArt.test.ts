import { describe, expect, it } from 'vitest';
import { CITY_IDS, PIECES_PER_CITY } from '../../core/meta';
import { cityArt } from './cityArt';

describe('city art', () => {
  it.each(CITY_IDS)('%s has one drawn piece per level of its chapter', (city) => {
    const markup = cityArt(
      city,
      Array.from({ length: PIECES_PER_CITY }, () => false),
    );
    expect(markup.match(/class="piece /g)).toHaveLength(PIECES_PER_CITY);
  });
});
