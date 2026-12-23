import { describe, expect, it } from 'vitest';
import {
  LANDMARK_IDS,
  LANDMARKS_OF_CITY,
  landmarkDrawing,
  landmarkMosaic,
  SKY_MOODS,
} from './landmarks';
import { TILE_COLORS } from './colors';

describe('landmark silhouettes', () => {
  it.each(LANDMARK_IDS)('%s is a 13 by 13 drawing in the known roles', (id) => {
    const drawing = landmarkDrawing(id);
    expect(drawing).toHaveLength(13);
    for (const row of drawing) expect(row).toMatch(/^[.XKOWLD]{13}$/);
    // The silhouette itself is there and stands on something.
    expect(drawing.join('')).toContain('K');
  });

  it('gives each of the last three cities four landmarks of its own', () => {
    const all = Object.values(LANDMARKS_OF_CITY).flat();
    expect(Object.keys(LANDMARKS_OF_CITY)).toEqual(['ravenna', 'granada', 'yogyakarta']);
    for (const list of Object.values(LANDMARKS_OF_CITY)) expect(list).toHaveLength(4);
    expect(new Set(all).size).toBe(LANDMARK_IDS.length);
  });

  it('paints every landmark in every sky with consecutive digits and real tile colours', () => {
    for (const landmark of LANDMARK_IDS)
      for (const sky of SKY_MOODS)
        for (const colors of [3, 4, 5, 6]) {
          const { rows, palette } = landmarkMosaic({ landmark, sky, mirror: false }, colors);
          expect(rows).toHaveLength(13);
          expect(palette.length).toBeGreaterThanOrEqual(2);
          expect(palette.length).toBeLessThanOrEqual(colors);
          for (const color of palette) expect(TILE_COLORS).toContain(color);
          const digits = new Set(rows.join('').replace(/\./g, ''));
          expect([...digits].sort()).toEqual(palette.map((_, i) => String(i + 1)));
        }
  });

  it('mirrors a drawing left to right', () => {
    const plain = landmarkMosaic({ landmark: 'belltower', sky: 'day', mirror: false }, 6);
    const mirrored = landmarkMosaic({ landmark: 'belltower', sky: 'day', mirror: true }, 6);
    const flip = (rows: string[], palette: string[]): string[] =>
      rows.map((row) =>
        [...row]
          .reverse()
          .map((d) => (d === '.' ? '.' : palette[Number(d) - 1]))
          .join(','),
      );
    const named = (rows: string[], palette: string[]): string[] =>
      rows.map((row) => [...row].map((d) => (d === '.' ? '.' : palette[Number(d) - 1])).join(','));
    expect(named(mirrored.rows, mirrored.palette)).toEqual(flip(plain.rows, plain.palette));
  });
});
