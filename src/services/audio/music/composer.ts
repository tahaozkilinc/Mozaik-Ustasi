import { createRng, hashSeed } from '../../../core/rng';
import {
  cycleBars,
  degreeHz,
  parsePhrase,
  semitoneHz,
  type ChordLayer,
  type DroneLayer,
  type Layer,
  type MelodyLayer,
  type MusicEvent,
  type OstinatoLayer,
  type ParsedPhrase,
  type PatternLayer,
  type Theme,
} from './score';

/** Notes at least this long (in beats) can take a grace note or a bend. */
const HELD_BEATS = 1;
const GRACE_BEATS = 0.125;
/** How far ahead of the next drone note the old one keeps sounding, for a seamless join. */
const DRONE_OVERLAP_BEATS = 1;
/** Strum spread: each string a little after the one before. */
const STRUM_STEP_BEATS = 0.03;

const phraseCache = new Map<string, ParsedPhrase>();

function parsed(text: string): ParsedPhrase {
  let phrase = phraseCache.get(text);
  if (!phrase) {
    phrase = parsePhrase(text);
    phraseCache.set(text, phrase);
  }
  return phrase;
}

interface Placement {
  /** Index of the section this bar falls in. */
  readonly section: number;
  readonly lastBarOfSection: boolean;
  readonly active: ReadonlySet<string>;
}

export function placeBar(theme: Theme, bar: number): Placement {
  const total = cycleBars(theme);
  let position = ((bar % total) + total) % total;
  for (let index = 0; index < theme.sections.length; index++) {
    const section = theme.sections[index]!;
    if (position < section.bars) {
      return {
        section: index,
        lastBarOfSection: position === section.bars - 1,
        active: new Set(section.layers),
      };
    }
    position -= section.bars;
  }
  throw new Error('unreachable: bar outside the cycle');
}

/** Events of a phrase that start inside the window [from, from + length) beats. */
function window(
  notes: ParsedPhrase['notes'],
  from: number,
  length: number,
  visit: (degree: number, start: number, beats: number, index: number) => void,
): void {
  let at = 0;
  notes.forEach((note, index) => {
    if (note.degree !== null && at >= from - 1e-9 && at < from + length - 1e-9) {
      visit(note.degree, at - from, note.beats, index);
    }
    at += note.beats;
  });
}

function melody(theme: Theme, layer: MelodyLayer, bar: number, seed: number): MusicEvent[] {
  const slot = Math.floor(bar / layer.bars);
  const letter = layer.form[((slot % layer.form.length) + layer.form.length) % layer.form.length];
  const variants = letter ? layer.phrases[letter] : undefined;
  if (!variants || variants.length === 0) return [];
  const key = layer.seedKey ?? layer.name;
  const choice = createRng(hashSeed(`${seed}:${key}:${slot}`));
  const phrase = parsed(choice.pick(variants));
  const from = (bar - slot * layer.bars) * theme.beatsPerBar;
  const events: MusicEvent[] = [];

  window(phrase.notes, from, theme.beatsPerBar, (degree, start, beats, index) => {
    const touch = createRng(hashSeed(`${seed}:${layer.name}:${slot}:${index}`));
    const voices = layer.harmony ? [degree, degree + layer.harmony] : [degree];
    let begin = start;
    let length = beats;
    if (layer.ornament && beats >= HELD_BEATS && touch.chance(layer.ornament)) {
      events.push({
        beat: begin,
        beats: GRACE_BEATS,
        voice: layer.voice,
        hz: degreeHz(theme, degree + 1, layer.octave),
        velocity: layer.velocity * 0.7,
      });
      begin += GRACE_BEATS;
      length -= GRACE_BEATS;
    }
    const bend = layer.bend !== undefined && beats >= HELD_BEATS && touch.chance(layer.bend);
    voices.forEach((d, voiceIndex) => {
      const hz = degreeHz(theme, d, layer.octave);
      const velocity = layer.velocity * (voiceIndex === 0 ? 1 : 0.65);
      // Only held notes are rolled; short ones would turn into a blur.
      const roll = layer.tremolo !== undefined && length >= Math.max(HELD_BEATS, layer.tremolo * 4);
      if (roll && layer.tremolo) {
        for (let t = 0; t < length - 1e-9; t += layer.tremolo) {
          const swell = t === 0 ? 1 : 0.55 + 0.1 * Math.sin(t * 3);
          events.push({
            beat: begin + t,
            beats: layer.tremolo,
            voice: layer.voice,
            hz,
            velocity: velocity * swell,
          });
        }
      } else {
        events.push({
          beat: begin,
          beats: length,
          voice: layer.voice,
          hz,
          velocity,
          ...(bend ? { bend } : {}),
        });
      }
    });
  });
  return events;
}

function ostinato(theme: Theme, layer: OstinatoLayer, bar: number, seed: number): MusicEvent[] {
  const phrase = parsed(layer.notes);
  const from = (((bar % layer.bars) + layer.bars) % layer.bars) * theme.beatsPerBar;
  const accent = createRng(hashSeed(`${seed}:${layer.name}:${bar}`));
  const events: MusicEvent[] = [];
  window(phrase.notes, from, theme.beatsPerBar, (degree, start, beats) => {
    events.push({
      beat: start,
      beats,
      voice: layer.voice,
      hz: degreeHz(theme, degree, layer.octave),
      velocity: layer.velocity * (start === 0 ? 1 : 0.8 + accent.next() * 0.15),
    });
  });
  return events;
}

function drone(theme: Theme, layer: DroneLayer, bar: number): MusicEvent[] {
  if (bar % layer.bars !== 0) return [];
  return layer.degrees.map((degree) => ({
    beat: 0,
    beats: layer.bars * theme.beatsPerBar + DRONE_OVERLAP_BEATS,
    voice: layer.voice,
    hz: degreeHz(theme, degree, layer.octave),
    velocity: layer.velocity,
  }));
}

function pattern(
  theme: Theme,
  layer: PatternLayer,
  bar: number,
  seed: number,
  lastBarOfSection: boolean,
): MusicEvent[] {
  const steps =
    lastBarOfSection && layer.fill
      ? layer.fill
      : layer.bars[((bar % layer.bars.length) + layer.bars.length) % layer.bars.length];
  if (!steps) return [];
  const feel = createRng(hashSeed(`${seed}:${layer.name}:${bar}`));
  const step = 1 / layer.stepsPerBeat;
  const events: MusicEvent[] = [];
  [...steps].forEach((symbol, index) => {
    for (const hit of layer.hits[symbol] ?? []) {
      events.push({
        beat: index * step,
        beats: step,
        voice: hit.voice,
        hz: degreeHz(theme, hit.degree ?? 0, hit.octave ?? 0),
        velocity: hit.velocity * (0.88 + feel.next() * 0.24),
      });
    }
  });
  return events;
}

function chords(theme: Theme, layer: ChordLayer, bar: number): MusicEvent[] {
  const name = layer.progression[bar % layer.progression.length];
  const tones = name ? layer.chords[name] : undefined;
  const steps = layer.patterns[bar % layer.patterns.length];
  if (!tones || !steps) return [];
  const root = tones[0] as number;
  const step = 1 / layer.stepsPerBeat;
  const events: MusicEvent[] = [];
  [...steps].forEach((symbol, index) => {
    const beat = index * step;
    if (symbol === 'B' || symbol === 'b') {
      const offset = symbol === 'B' ? 0 : 7;
      // Keep the bass inside one octave below the chord so it never jumps around.
      const semis = ((((root + offset) % 12) + 12) % 12) - 12;
      events.push({
        beat,
        beats: step * 2,
        voice: layer.bassVoice,
        hz: semitoneHz(theme, semis, layer.octave),
        velocity: layer.velocity * 1.4,
      });
    } else if (symbol === 'D' || symbol === 'U') {
      const order = symbol === 'D' ? tones : [...tones].reverse();
      order.forEach((semis, i) => {
        events.push({
          beat: beat + i * STRUM_STEP_BEATS,
          beats: step,
          voice: layer.voice,
          hz: semitoneHz(theme, semis, layer.octave),
          velocity: layer.velocity * (symbol === 'D' ? 1 : 0.7),
        });
      });
    }
  });
  return events;
}

function layerEvents(
  theme: Theme,
  layer: Layer,
  bar: number,
  seed: number,
  lastBarOfSection: boolean,
): MusicEvent[] {
  switch (layer.kind) {
    case 'melody':
      return melody(theme, layer, bar, seed);
    case 'ostinato':
      return ostinato(theme, layer, bar, seed);
    case 'drone':
      return drone(theme, layer, bar);
    case 'pattern':
      return pattern(theme, layer, bar, seed, lastBarOfSection);
    case 'chords':
      return chords(theme, layer, bar);
  }
}

/**
 * Everything that sounds in one bar. Pure and stateless: any bar of any theme can be
 * computed on its own from (theme, bar, seed), which keeps the live scheduler simple and
 * lets tests check the music without an audio device.
 */
export function composeBar(theme: Theme, bar: number, seed: number): MusicEvent[] {
  const placement = placeBar(theme, bar);
  return theme.layers
    .filter((layer) => placement.active.has(layer.name))
    .flatMap((layer) => layerEvents(theme, layer, bar, seed, placement.lastBarOfSection))
    .sort((a, b) => a.beat - b.beat);
}
