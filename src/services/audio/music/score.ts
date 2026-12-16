import type { CityId } from '../../../core/meta';

/** Every sound a theme can ask for; instruments.ts turns each one into WebAudio nodes. */
export const VOICES = [
  // Plucked strings (Karplus-Strong).
  'lyre',
  'oud',
  'kanun',
  'guembri',
  'portuguese',
  'guitar',
  'bass',
  'koto',
  // Wind and voice.
  'ney',
  'shakuhachi',
  'reed',
  'chant',
  'ison',
  'drone',
  // Struck.
  'marimba',
  'bell',
  // Percussion: pitch comes from the voice itself.
  'frameLow',
  'frameHigh',
  'jingles',
  'dum',
  'tek',
  'ka',
  'qraqeb',
  'clap',
  'crotales',
  'woodblock',
  'stomp',
] as const;
export type Voice = (typeof VOICES)[number];

/** A note in a phrase: a scale degree (null for a rest) and its length in beats. */
export interface ScoreNote {
  readonly degree: number | null;
  readonly beats: number;
}

export interface MelodyLayer {
  readonly kind: 'melody';
  readonly name: string;
  readonly voice: Voice;
  /** Octaves above the theme's tonic. */
  readonly octave: number;
  readonly velocity: number;
  /** Bars one phrase lasts. */
  readonly bars: number;
  /** Order in which phrase letters come round, e.g. "ABAC". */
  readonly form: string;
  /** Each letter has one or more written variants; one is picked per pass. */
  readonly phrases: Readonly<Record<string, readonly string[]>>;
  /** Layers sharing a key pick the same variants, so they can double each other. */
  readonly seedKey?: string;
  /** Re-strike held notes every `tremolo` beats (kanun, guitarra and marimba rolls). */
  readonly tremolo?: number;
  /** Chance of a grace note one degree up before a held note. */
  readonly ornament?: number;
  /** Chance of a pitch bend on a held note (koto oshide). */
  readonly bend?: number;
  /** Adds a second line this many degrees above (marimba thirds). */
  readonly harmony?: number;
}

export interface OstinatoLayer {
  readonly kind: 'ostinato';
  readonly name: string;
  readonly voice: Voice;
  readonly octave: number;
  readonly velocity: number;
  readonly bars: number;
  readonly notes: string;
}

export interface DroneLayer {
  readonly kind: 'drone';
  readonly name: string;
  readonly voice: Voice;
  readonly octave: number;
  readonly velocity: number;
  /** Each drone note is held this many bars, then struck again. */
  readonly bars: number;
  readonly degrees: readonly number[];
}

export interface Hit {
  readonly voice: Voice;
  readonly velocity: number;
  /** Pitched hits (bells) need a degree; drums ignore it. */
  readonly degree?: number;
  readonly octave?: number;
}

export interface PatternLayer {
  readonly kind: 'pattern';
  readonly name: string;
  readonly stepsPerBeat: number;
  /** One string per bar, one character per step; cycled. "." is silence. */
  readonly bars: readonly string[];
  /** Played instead on the last bar of every section, when given. */
  readonly fill?: string;
  readonly hits: Readonly<Record<string, readonly Hit[]>>;
}

export interface ChordLayer {
  readonly kind: 'chords';
  readonly name: string;
  readonly voice: Voice;
  readonly bassVoice: Voice;
  readonly octave: number;
  readonly velocity: number;
  readonly stepsPerBeat: number;
  /** One chord name per bar, cycled. */
  readonly progression: readonly string[];
  /** Semitones above the tonic for each chord name; the first one is the root. */
  readonly chords: Readonly<Record<string, readonly number[]>>;
  /** One string per bar, cycled: B root bass, b fifth bass, D down strum, U up strum. */
  readonly patterns: readonly string[];
}

export type Layer = MelodyLayer | OstinatoLayer | DroneLayer | PatternLayer | ChordLayer;

export interface Section {
  readonly bars: number;
  readonly layers: readonly string[];
}

export interface Theme {
  readonly city: CityId;
  readonly bpm: number;
  readonly beatsPerBar: number;
  readonly tonicHz: number;
  /** Cents above the tonic within one octave, starting at 0. Not limited to 12-TET. */
  readonly scale: readonly number[];
  /** Share of the signal sent to the room reverb. */
  readonly reverb: number;
  /** Overall gain, used to even out loudness between themes. */
  readonly level: number;
  /** Played in order and then repeated: this is the arrangement. */
  readonly sections: readonly Section[];
  readonly layers: readonly Layer[];
}

/** One sound to make, relative to the start of its bar. */
export interface MusicEvent {
  readonly beat: number;
  readonly beats: number;
  readonly voice: Voice;
  readonly hz: number;
  readonly velocity: number;
  readonly bend?: boolean;
}

const durationPattern = /^(\d+(?:\.\d+)?)(?:\/(\d+))?$/;

function parseDuration(text: string, token: string): number {
  const match = durationPattern.exec(text);
  if (!match) throw new Error(`bad duration in "${token}"`);
  const value = Number(match[1]) / (match[2] ? Number(match[2]) : 1);
  if (!(value > 0)) throw new Error(`empty duration in "${token}"`);
  return value;
}

export interface ParsedPhrase {
  readonly notes: readonly ScoreNote[];
  /** Beats elapsed at each "|" bar line, so tests can check the bars add up. */
  readonly barLines: readonly number[];
  readonly beats: number;
}

/**
 * Reads phrase notation: space-separated "degree:beats" tokens, "r" for a rest, "|" for a bar
 * line. Beats may be fractions ("2/3") so triplet feels can be written exactly.
 */
export function parsePhrase(text: string): ParsedPhrase {
  const notes: ScoreNote[] = [];
  const barLines: number[] = [];
  let beats = 0;
  for (const token of text.trim().split(/\s+/)) {
    if (token === '|') {
      barLines.push(beats);
      continue;
    }
    const [degreeText, durationText] = token.split(':');
    if (degreeText === undefined || durationText === undefined) {
      throw new Error(`bad token "${token}"`);
    }
    const length = parseDuration(durationText, token);
    let degree: number | null = null;
    if (degreeText !== 'r') {
      degree = Number(degreeText);
      if (!Number.isInteger(degree)) throw new Error(`bad degree in "${token}"`);
    }
    notes.push({ degree, beats: length });
    beats += length;
  }
  return { notes, barLines, beats };
}

/** Frequency of a scale degree; degrees outside the scale wrap into other octaves. */
export function degreeHz(theme: Theme, degree: number, octave = 0): number {
  const size = theme.scale.length;
  const wrapped = ((degree % size) + size) % size;
  const octaves = octave + Math.floor(degree / size);
  const cents = (theme.scale[wrapped] as number) + 1200 * octaves;
  return theme.tonicHz * 2 ** (cents / 1200);
}

/** Frequency a number of equal-tempered semitones from the tonic (for chords). */
export function semitoneHz(theme: Theme, semitones: number, octave = 0): number {
  return theme.tonicHz * 2 ** (semitones / 12 + octave);
}

export const secondsPerBeat = (theme: Theme): number => 60 / theme.bpm;

export const cycleBars = (theme: Theme): number =>
  theme.sections.reduce((sum, section) => sum + section.bars, 0);
