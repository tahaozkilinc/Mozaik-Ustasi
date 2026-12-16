import { describe, expect, it } from 'vitest';
import { CITY_IDS } from '../../../core/meta';
import { composeBar, placeBar } from './composer';
import { cycleBars, degreeHz, parsePhrase, VOICES, type Theme } from './score';
import { THEMES } from './themes';

const themes = CITY_IDS.map((city) => [city, THEMES[city]] as const);

function expectWholeBars(text: string, theme: Theme, bars: number): void {
  const phrase = parsePhrase(text);
  expect(phrase.barLines).toHaveLength(bars);
  phrase.barLines.forEach((at, i) => expect(at).toBeCloseTo((i + 1) * theme.beatsPerBar, 9));
  expect(phrase.beats).toBeCloseTo(bars * theme.beatsPerBar, 9);
}

describe('phrase notation', () => {
  it('reads degrees, rests, fractions and bar lines', () => {
    const phrase = parsePhrase('0:1 -2:1/3 r:2/3 | 4:2 |');
    expect(phrase.notes).toEqual([
      { degree: 0, beats: 1 },
      { degree: -2, beats: 1 / 3 },
      { degree: null, beats: 2 / 3 },
      { degree: 4, beats: 2 },
    ]);
    expect(phrase.barLines).toEqual([2, 4]);
  });

  it('rejects malformed tokens', () => {
    expect(() => parsePhrase('0')).toThrow();
    expect(() => parsePhrase('x:1')).toThrow();
    expect(() => parsePhrase('1.5:1')).toThrow();
    expect(() => parsePhrase('0:0')).toThrow();
  });

  it('wraps degrees into neighbouring octaves', () => {
    const theme = THEMES.ottoman;
    const size = theme.scale.length;
    expect(degreeHz(theme, size)).toBeCloseTo(theme.tonicHz * 2, 6);
    expect(degreeHz(theme, -size)).toBeCloseTo(theme.tonicHz / 2, 6);
    expect(degreeHz(theme, 0, 1)).toBeCloseTo(theme.tonicHz * 2, 6);
  });
});

describe('city themes', () => {
  it('has one theme per city', () => {
    for (const [city, theme] of themes) expect(theme.city).toBe(city);
  });

  it.each(themes)('%s: every written bar adds up', (_, theme) => {
    for (const layer of theme.layers) {
      if (layer.kind === 'melody') {
        for (const variants of Object.values(layer.phrases)) {
          for (const text of variants) expectWholeBars(text, theme, layer.bars);
        }
        for (const letter of layer.form) expect(layer.phrases[letter]).toBeDefined();
      }
      if (layer.kind === 'ostinato') expectWholeBars(layer.notes, theme, layer.bars);
      if (layer.kind === 'pattern') {
        for (const steps of [...layer.bars, ...(layer.fill ? [layer.fill] : [])]) {
          expect(steps).toHaveLength(theme.beatsPerBar * layer.stepsPerBeat);
          for (const symbol of steps) {
            if (symbol !== '.') expect(layer.hits[symbol]).toBeDefined();
          }
        }
      }
      if (layer.kind === 'chords') {
        for (const name of layer.progression) expect(layer.chords[name]).toBeDefined();
        for (const steps of layer.patterns) {
          expect(steps).toHaveLength(theme.beatsPerBar * layer.stepsPerBeat);
          expect(steps).toMatch(/^[BbDU.]+$/);
        }
      }
    }
  });

  it.each(themes)('%s: sections line up with every phrase and progression', (_, theme) => {
    const names = new Set(theme.layers.map((layer) => layer.name));
    const used = new Set(theme.sections.flatMap((section) => section.layers));
    for (const name of used) expect(names.has(name)).toBe(true);
    for (const name of names) expect(used.has(name)).toBe(true);

    let start = 0;
    for (const section of theme.sections) {
      for (const layer of theme.layers) {
        if (!section.layers.includes(layer.name)) continue;
        if (layer.kind === 'melody' || layer.kind === 'ostinato' || layer.kind === 'drone') {
          expect(start % layer.bars).toBe(0);
          expect(section.bars % layer.bars).toBe(0);
        }
      }
      start += section.bars;
    }
    for (const layer of theme.layers) {
      if (layer.kind === 'chords') expect(cycleBars(theme) % layer.progression.length).toBe(0);
    }
  });

  it.each(themes)('%s: bars are deterministic, in time and audible', (_, theme) => {
    const voices = new Set<string>(VOICES);
    for (let bar = 0; bar < cycleBars(theme) * 2; bar++) {
      const events = composeBar(theme, bar, 7);
      expect(composeBar(theme, bar, 7)).toEqual(events);
      for (const event of events) {
        expect(voices.has(event.voice)).toBe(true);
        expect(event.beat).toBeGreaterThanOrEqual(0);
        expect(event.beat).toBeLessThan(theme.beatsPerBar);
        expect(event.beats).toBeGreaterThan(0);
        expect(event.hz).toBeGreaterThan(50);
        expect(event.hz).toBeLessThan(2500);
        expect(event.velocity).toBeGreaterThan(0);
        expect(event.velocity).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each(themes)('%s: something sounds in every bar', (_, theme) => {
    for (let bar = 0; bar < cycleBars(theme); bar++) {
      const placement = placeBar(theme, bar);
      // Drones only strike on their first bar; the sound carries over the rest.
      const carried = theme.layers.some(
        (layer) => layer.kind === 'drone' && placement.active.has(layer.name),
      );
      if (!carried) expect(composeBar(theme, bar, 1).length).toBeGreaterThan(0);
    }
  });

  it('varies the written phrases between plays', () => {
    const melodyOf = (seed: number): string =>
      Array.from({ length: cycleBars(THEMES.ottoman) }, (_, bar) =>
        composeBar(THEMES.ottoman, bar, seed)
          .filter((event) => event.voice === 'oud')
          .map((event) => event.hz.toFixed(1))
          .join(','),
      ).join('|');
    const distinct = new Set([1, 2, 3, 4, 5, 6].map(melodyOf));
    expect(distinct.size).toBeGreaterThan(1);
  });

  it('lets the kanun double the oud note for note', () => {
    const theme = THEMES.ottoman;
    const kanunBar = theme.sections.slice(0, 2).reduce((sum, s) => sum + s.bars, 0);
    for (let bar = kanunBar; bar < kanunBar + 8; bar++) {
      const events = composeBar(theme, bar, 11);
      const oudStarts = events
        .filter((e) => e.voice === 'oud' && e.hz > theme.tonicHz * 0.9)
        .map((e) => e.beat);
      const kanunStarts = new Set(events.filter((e) => e.voice === 'kanun').map((e) => e.beat));
      for (const beat of oudStarts) expect(kanunStarts.has(beat)).toBe(true);
    }
  });
});
