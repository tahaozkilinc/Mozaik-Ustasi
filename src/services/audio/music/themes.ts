import type { CityId } from '../../../core/meta';
import type { Hit, Theme } from './score';

/*
 * One short piece per city, written as phrases and patterns that the composer varies on every
 * pass. These are evocations made from each tradition's scale, instruments and rhythm, not
 * transcriptions of real songs. Cents follow common practice: Turkish makams use their own
 * intervals (the Hicaz second, the Ussak half-flat), so they are not rounded to 12-TET.
 */

const hit = (voice: Hit['voice'], velocity: number): Hit => ({ voice, velocity });

const SCALES = {
  dorian: [0, 200, 300, 500, 700, 900, 1000],
  phrygian: [0, 100, 300, 500, 700, 800, 1000],
  /** Byzantine first mode, approximated: a low second and a slightly low sixth. */
  protos: [0, 180, 300, 500, 700, 880, 1000],
  /** Makam Ussak: the second sits between E-flat and E. */
  ussak: [0, 165, 294, 498, 702, 792, 996],
  /** Makam Hicaz: the wide step between the second and third is its signature. */
  hicaz: [0, 112, 386, 498, 702, 792, 996],
  minorPentatonic: [0, 300, 500, 700, 1000],
  harmonicMinor: [0, 200, 300, 500, 700, 800, 1100],
  major: [0, 200, 400, 500, 700, 900, 1100],
  /** Miyako-bushi (in scale), the koto's usual tuning. */
  miyakoBushi: [0, 100, 500, 700, 800],
  /** Shashmaqam's Buzruk mode, approximated: a natural minor with a bright fourth. */
  buzruk: [0, 200, 300, 500, 700, 800, 1000],
  /** Raag Bhairav in just intonation: flat second and sixth around a bright third. */
  bhairav: [0, 112, 386, 498, 702, 814, 1088],
  /** Maqam Bayati: the neutral second, three quarters of a tone above the tonic. */
  bayati: [0, 150, 300, 500, 700, 800, 1000],
  /** Dastgah Shur, approximated: a low (koron) second and a low sixth. */
  shur: [0, 140, 300, 500, 700, 840, 1000],
  /** The Andean pentatonic, major form, as played on quena and charango. */
  andean: [0, 200, 400, 700, 900],
  /** Javanese slendro, approximated: five nearly equal steps to the octave. */
  slendro: [0, 240, 480, 720, 960],
} as const;

const D3 = 146.83;
const E3 = 164.81;
const D4 = 293.66;
const A2 = 110;
const A3 = 220;
const G3 = 196;
const C3 = 130.81;

const troy: Theme = {
  city: 'troy',
  bpm: 72,
  beatsPerBar: 4,
  tonicHz: D3,
  scale: SCALES.dorian,
  reverb: 0.35,
  level: 1.1,
  sections: [
    { bars: 4, layers: ['arp'] },
    { bars: 16, layers: ['arp', 'tune', 'drum'] },
    { bars: 8, layers: ['arp', 'tune'] },
  ],
  layers: [
    {
      kind: 'ostinato',
      name: 'arp',
      voice: 'lyre',
      octave: 0,
      velocity: 0.45,
      bars: 2,
      notes:
        '0:1/2 4:1/2 7:1/2 9:1/2 7:1/2 4:1/2 2:1/2 4:1/2 | -1:1/2 3:1/2 6:1/2 8:1/2 6:1/2 3:1/2 1:1/2 3:1/2 |',
    },
    {
      kind: 'melody',
      name: 'tune',
      voice: 'lyre',
      octave: 1,
      velocity: 0.7,
      bars: 4,
      form: 'ABAC',
      ornament: 0.15,
      phrases: {
        A: [
          '4:1.5 5:0.5 4:1 3:1 | 2:1 3:1 4:2 | 2:1.5 1:0.5 0:1 1:1 | 2:3 r:1 |',
          '4:1 5:1 6:1 5:1 | 4:1 3:1 2:2 | 3:1 2:1 1:1 -1:1 | 0:3 r:1 |',
        ],
        B: [
          '7:2 6:1 5:1 | 4:1.5 5:0.5 6:2 | 5:1 4:1 3:1 2:1 | 4:3 r:1 |',
          '6:1 7:1 8:2 | 7:1 6:1 5:2 | 4:1 5:1 4:1 3:1 | 4:3 r:1 |',
        ],
        C: ['2:1 4:1 3:1 2:1 | 1:2 0:1 -1:1 | 0:1 1:1 2:1 1:1 | 0:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'drum',
      stepsPerBeat: 2,
      bars: ['D..t..t.', 'D..t..tt'],
      hits: { D: [hit('frameLow', 0.6)], t: [hit('frameHigh', 0.32)] },
    },
  ],
};

const ephesus: Theme = {
  city: 'ephesus',
  bpm: 108,
  beatsPerBar: 3,
  tonicHz: E3,
  scale: SCALES.phrygian,
  reverb: 0.3,
  level: 1.2,
  sections: [
    { bars: 4, layers: ['pipe', 'strum'] },
    { bars: 16, layers: ['pipe', 'strum', 'aulos', 'drum', 'cymbal'] },
    { bars: 8, layers: ['pipe', 'strum', 'aulos'] },
  ],
  layers: [
    {
      kind: 'drone',
      name: 'pipe',
      voice: 'reed',
      octave: 0,
      velocity: 0.16,
      bars: 4,
      degrees: [0],
    },
    {
      kind: 'ostinato',
      name: 'strum',
      voice: 'lyre',
      octave: 0,
      velocity: 0.42,
      bars: 2,
      notes: '0:1 4:1/2 7:1/2 4:1 | -1:1 3:1/2 6:1/2 3:1 |',
    },
    {
      kind: 'melody',
      name: 'aulos',
      voice: 'reed',
      octave: 1,
      velocity: 0.5,
      bars: 4,
      form: 'ABAB',
      ornament: 0.3,
      phrases: {
        A: [
          '4:1 5:0.5 4:0.5 3:1 | 4:2 r:1 | 3:0.5 2:0.5 1:1 2:1 | 1:1 0:2 |',
          '4:1 5:1 6:1 | 7:2 6:1 | 5:0.5 4:0.5 3:1 2:1 | 1:1 0:2 |',
        ],
        B: [
          '7:1.5 6:0.5 5:1 | 4:1 5:1 4:1 | 3:1 2:0.5 1:0.5 2:1 | 1:3 |',
          '2:1 3:1 4:1 | 5:1.5 4:0.5 3:1 | 2:1 1:1 -1:1 | 0:3 |',
        ],
      },
    },
    {
      kind: 'pattern',
      name: 'drum',
      stepsPerBeat: 2,
      bars: ['D.t.t.', 'D.ttt.'],
      hits: { D: [hit('frameLow', 0.55)], t: [hit('frameHigh', 0.3)] },
    },
    {
      kind: 'pattern',
      name: 'cymbal',
      stepsPerBeat: 1,
      bars: ['x..', '...', '..x', '...'],
      hits: { x: [hit('crotales', 0.22)] },
    },
  ],
};

const byzantium: Theme = {
  city: 'byzantium',
  bpm: 56,
  beatsPerBar: 4,
  tonicHz: D3,
  scale: SCALES.protos,
  reverb: 0.6,
  level: 0.85,
  sections: [
    { bars: 4, layers: ['ison', 'bell'] },
    { bars: 16, layers: ['ison', 'chant', 'bell'] },
    { bars: 4, layers: ['ison'] },
  ],
  layers: [
    {
      kind: 'drone',
      name: 'ison',
      voice: 'ison',
      octave: 0,
      velocity: 0.5,
      bars: 4,
      degrees: [0],
    },
    {
      kind: 'melody',
      name: 'chant',
      voice: 'chant',
      octave: 1,
      velocity: 0.55,
      bars: 4,
      form: 'ABAC',
      phrases: {
        A: [
          '0:1 1:1 2:2 | 2:1 3:1 2:1 1:1 | 2:2 1:1 0:1 | 0:3 r:1 |',
          '0:2 2:1 3:1 | 4:2 3:1 2:1 | 1:1 2:1 1:1 0:1 | 0:3 r:1 |',
        ],
        B: ['2:1 3:1 4:2 | 4:1 5:0.5 4:0.5 3:1 2:1 | 3:2 2:1 1:1 | 2:3 r:1 |'],
        C: ['4:2 3:1 2:1 | 1:1 2:1 3:2 | 2:1 1:1 -1:1 0:1 | 0:3 r:1 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'bell',
      stepsPerBeat: 1,
      bars: ['x...', '....', '....', '....', '....', '....', '....', '....'],
      hits: { x: [{ voice: 'bell', velocity: 0.3, degree: 0, octave: 1 }] },
    },
  ],
};

const konya: Theme = {
  city: 'konya',
  bpm: 132,
  beatsPerBar: 6,
  tonicHz: D4,
  scale: SCALES.ussak,
  reverb: 0.4,
  level: 0.75,
  sections: [
    { bars: 4, layers: ['drone'] },
    { bars: 8, layers: ['drone', 'ney'] },
    { bars: 16, layers: ['drone', 'ney', 'daf'] },
    { bars: 4, layers: ['drone', 'daf'] },
  ],
  layers: [
    {
      kind: 'drone',
      name: 'drone',
      voice: 'drone',
      octave: -1,
      velocity: 0.3,
      bars: 4,
      degrees: [0, 4],
    },
    {
      kind: 'melody',
      name: 'ney',
      voice: 'ney',
      octave: 0,
      velocity: 0.6,
      bars: 4,
      form: 'ABAC',
      ornament: 0.2,
      phrases: {
        A: [
          '3:3 2:1 1:2 | 2:4 r:2 | 1:1 2:1 3:2 2:1 1:1 | 0:6 |',
          '4:2 3:2 2:2 | 3:3 2:1 1:2 | 2:2 1:2 0:2 | 0:6 |',
        ],
        B: [
          '4:4 5:1 4:1 | 3:2 4:2 3:1 2:1 | 3:3 2:1 1:2 | 2:5 r:1 |',
          '4:2 5:2 6:2 | 7:4 6:1 5:1 | 4:2 3:2 2:2 | 3:6 |',
        ],
        C: ['7:3 6:1 5:2 | 4:4 3:2 | 2:2 3:1 2:1 1:2 | 0:5 r:1 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'daf',
      stepsPerBeat: 1,
      bars: ['D..t.t', 'D..tt.'],
      fill: 'D.tDtt',
      hits: {
        D: [hit('frameLow', 0.6), hit('jingles', 0.12)],
        t: [hit('frameHigh', 0.3), hit('jingles', 0.22)],
      },
    },
  ],
};

const ottoman: Theme = {
  city: 'ottoman',
  bpm: 96,
  beatsPerBar: 4,
  tonicHz: D4,
  scale: SCALES.hicaz,
  reverb: 0.22,
  level: 1,
  sections: [
    { bars: 4, layers: ['bass', 'darbuka'] },
    { bars: 16, layers: ['bass', 'oud', 'darbuka', 'tef'] },
    { bars: 8, layers: ['bass', 'oud', 'kanun', 'darbuka', 'tef'] },
    { bars: 4, layers: ['bass', 'darbuka', 'tef'] },
  ],
  layers: [
    {
      kind: 'ostinato',
      name: 'bass',
      voice: 'oud',
      octave: -1,
      velocity: 0.45,
      bars: 1,
      notes: '0:1.5 0:0.5 -3:1 r:1 |',
    },
    {
      kind: 'melody',
      name: 'oud',
      voice: 'oud',
      octave: 0,
      velocity: 0.65,
      bars: 2,
      form: 'AABC',
      ornament: 0.25,
      phrases: {
        A: [
          '4:1 3:0.5 2:0.5 3:1 2:0.5 1:0.5 | 2:1 1:0.5 0:0.5 0:2 |',
          '0:0.5 1:0.5 2:0.5 3:0.5 4:1 5:1 | 4:0.5 3:0.5 2:0.5 1:0.5 2:2 |',
        ],
        B: ['4:0.5 5:0.5 6:0.5 7:0.5 6:1 5:0.5 4:0.5 | 5:1 4:0.5 3:0.5 4:2 |'],
        C: ['3:0.5 2:0.5 1:0.5 2:0.5 3:1 2:0.5 1:0.5 | 1:1 0:0.5 -1:0.5 0:2 |'],
      },
    },
    {
      kind: 'melody',
      name: 'kanun',
      voice: 'kanun',
      octave: 1,
      velocity: 0.3,
      bars: 2,
      form: 'AABC',
      seedKey: 'oud',
      tremolo: 0.125,
      phrases: {
        A: [
          '4:1 3:0.5 2:0.5 3:1 2:0.5 1:0.5 | 2:1 1:0.5 0:0.5 0:2 |',
          '0:0.5 1:0.5 2:0.5 3:0.5 4:1 5:1 | 4:0.5 3:0.5 2:0.5 1:0.5 2:2 |',
        ],
        B: ['4:0.5 5:0.5 6:0.5 7:0.5 6:1 5:0.5 4:0.5 | 5:1 4:0.5 3:0.5 4:2 |'],
        C: ['3:0.5 2:0.5 1:0.5 2:0.5 3:1 2:0.5 1:0.5 | 1:1 0:0.5 -1:0.5 0:2 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'darbuka',
      stepsPerBeat: 2,
      bars: ['DT.TD.T.', 'DT.TD.TT', 'DT.TD.T.', 'DTkTDkTk'],
      fill: 'DTkTTkTk',
      hits: {
        D: [hit('dum', 0.7)],
        T: [hit('tek', 0.45)],
        k: [hit('ka', 0.28)],
      },
    },
    {
      kind: 'pattern',
      name: 'tef',
      stepsPerBeat: 2,
      bars: ['..x...x.'],
      hits: { x: [hit('jingles', 0.18)] },
    },
  ],
};

const fez: Theme = {
  city: 'fez',
  bpm: 104,
  beatsPerBar: 4,
  tonicHz: A2,
  scale: SCALES.minorPentatonic,
  reverb: 0.15,
  level: 0.85,
  sections: [
    { bars: 4, layers: ['guembri'] },
    { bars: 4, layers: ['guembri', 'qraqeb'] },
    { bars: 16, layers: ['guembri', 'qraqeb', 'clap', 'call'] },
    { bars: 8, layers: ['guembri', 'qraqeb'] },
  ],
  layers: [
    {
      kind: 'ostinato',
      name: 'guembri',
      voice: 'guembri',
      octave: 0,
      velocity: 0.8,
      bars: 2,
      notes:
        '0:2/3 0:1/3 r:1/3 0:1/3 3:1/3 2:2/3 0:1/3 -1:2/3 r:1/3 | 0:2/3 0:1/3 r:1/3 0:1/3 3:1/3 4:2/3 3:1/3 2:1/3 1:1/3 0:1/3 |',
    },
    {
      kind: 'melody',
      name: 'call',
      voice: 'chant',
      octave: 2,
      velocity: 0.4,
      bars: 4,
      form: 'AB',
      phrases: {
        A: [
          '2:2/3 3:1/3 4:1 3:2/3 2:1/3 1:1 | 0:3 r:1 | r:4 | r:4 |',
          '4:1 3:2/3 2:1/3 3:1 4:1 | 3:2/3 2:1/3 0:2 r:1 | r:4 | r:4 |',
        ],
        B: ['4:1 4:2/3 3:1/3 2:1 3:1 | 2:2/3 1:1/3 0:2 r:1 | r:4 | r:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'qraqeb',
      stepsPerBeat: 3,
      bars: ['X.xX.xX.xX.x'],
      hits: { X: [hit('qraqeb', 0.45)], x: [hit('qraqeb', 0.24)] },
    },
    {
      kind: 'pattern',
      name: 'clap',
      stepsPerBeat: 3,
      bars: ['...x.....x..'],
      hits: { x: [hit('clap', 0.32)] },
    },
  ],
};

const lisbon: Theme = {
  city: 'lisbon',
  bpm: 84,
  beatsPerBar: 4,
  tonicHz: A3,
  scale: SCALES.harmonicMinor,
  reverb: 0.25,
  level: 1.2,
  sections: [
    { bars: 4, layers: ['viola'] },
    { bars: 28, layers: ['viola', 'guitarra'] },
  ],
  layers: [
    {
      kind: 'chords',
      name: 'viola',
      voice: 'guitar',
      bassVoice: 'bass',
      octave: 0,
      velocity: 0.32,
      stepsPerBeat: 1,
      // Fado menor: eight bars out to the dominant and home, eight through the subdominant.
      // prettier-ignore
      progression: [
        'i', 'i', 'V7', 'V7', 'V7', 'V7', 'i', 'i',
        'i', 'I7', 'iv', 'iv', 'i', 'V7', 'i', 'i',
      ],
      chords: {
        i: [0, 3, 7, 12],
        I7: [0, 4, 7, 10],
        iv: [5, 8, 12, 17],
        V7: [-5, -1, 2, 5],
      },
      patterns: ['BDbD'],
    },
    {
      // Melody letters follow the 16-bar progression four bars at a time.
      kind: 'melody',
      name: 'guitarra',
      voice: 'portuguese',
      octave: 1,
      velocity: 0.55,
      bars: 4,
      form: 'ABCD',
      tremolo: 0.125,
      phrases: {
        A: [
          '4:1 3:0.5 2:0.5 4:1 7:1 | 6:0.5 5:0.5 4:3 | 3:1 2:0.5 1:0.5 3:1 6:1 | 5:0.5 4:0.5 1:3 |',
          '0:0.5 2:0.5 4:1 4:1 5:1 | 4:1 3:1 2:2 | 1:1 6:1 5:1 4:1 | 3:1 2:0.5 1:0.5 -1:2 |',
        ],
        B: [
          '6:1 5:1 4:1 3:1 | 1:1.5 3:0.5 5:2 | 4:1 2:0.5 0:0.5 2:1 4:1 | 0:4 |',
          '1:0.5 3:0.5 6:1 5:1 4:1 | 3:1 1:1 -1:2 | 0:1 2:1 4:1 7:1 | 4:2 0:2 |',
        ],
        C: [
          '7:1.5 6:0.5 7:1 4:1 | 4:1 7:1 4:2 | 5:1 3:1 5:1 7:1 | 7:2 5:1 3:1 |',
          '4:1 5:0.5 4:0.5 2:1 0:1 | 4:2 7:2 | 5:1.5 4:0.5 3:1 5:1 | 3:4 |',
        ],
        D: [
          '2:1 3:0.5 4:0.5 5:1 4:1 | 3:1 1:1 6:1 5:0.5 3:0.5 | 2:1 1:0.5 0:0.5 2:1 4:1 | 0:4 |',
          '4:2 2:1 0:1 | 1:1 -1:1 1:1 3:1 | 2:0.5 1:0.5 2:0.5 4:0.5 2:1 1:1 | 0:4 |',
        ],
      },
    },
  ],
};

const puebla: Theme = {
  city: 'puebla',
  // Counted in eighth notes: six to the bar, swinging between 6/8 and 3/4.
  bpm: 200,
  beatsPerBar: 6,
  tonicHz: G3,
  scale: SCALES.major,
  reverb: 0.15,
  level: 1.15,
  sections: [
    { bars: 4, layers: ['jarana'] },
    { bars: 16, layers: ['jarana', 'marimba'] },
    { bars: 8, layers: ['jarana', 'marimba', 'tarima'] },
    { bars: 4, layers: ['jarana', 'tarima'] },
  ],
  layers: [
    {
      kind: 'chords',
      name: 'jarana',
      voice: 'guitar',
      bassVoice: 'bass',
      octave: 0,
      velocity: 0.3,
      stepsPerBeat: 1,
      progression: ['I', 'I', 'IV', 'V7', 'I', 'IV', 'V7', 'I'],
      chords: {
        I: [0, 4, 7, 12],
        IV: [5, 9, 12, 17],
        V7: [-5, -1, 2, 5],
      },
      patterns: ['B.D.DU', 'B.Ub.U'],
    },
    {
      // Letters follow the 8-bar progression four bars at a time.
      kind: 'melody',
      name: 'marimba',
      voice: 'marimba',
      octave: 1,
      velocity: 0.5,
      bars: 4,
      form: 'AB',
      tremolo: 0.5,
      harmony: 2,
      phrases: {
        A: [
          '0:1 2:1 4:1 2:1 4:1 7:1 | 4:3 2:2 0:1 | 3:1 5:1 7:1 5:2 3:1 | 4:1 6:1 1:1 4:3 |',
          '4:2 2:1 4:2 7:1 | 6:1 5:1 4:1 2:3 | 3:2 5:1 3:2 1:1 | 1:1 3:1 6:1 4:3 |',
        ],
        B: [
          '2:1 4:1 7:3 4:1 | 5:2 3:1 5:2 7:1 | 6:1 4:1 3:1 1:2 4:1 | 0:6 |',
          '7:2 4:1 2:2 4:1 | 3:1 5:1 7:1 5:3 | 4:2 6:1 3:2 1:1 | 2:3 0:3 |',
        ],
      },
    },
    {
      kind: 'pattern',
      name: 'tarima',
      stepsPerBeat: 1,
      bars: ['x..x..', 'x.xx..', 'x..x..', 'x.x.x.'],
      hits: { x: [hit('stomp', 0.35)] },
    },
  ],
};

const kyoto: Theme = {
  city: 'kyoto',
  bpm: 63,
  beatsPerBar: 4,
  tonicHz: D4,
  scale: SCALES.miyakoBushi,
  reverb: 0.4,
  level: 1.4,
  sections: [
    { bars: 4, layers: ['ground'] },
    { bars: 16, layers: ['ground', 'koto'] },
    { bars: 16, layers: ['ground', 'shakuhachi'] },
    { bars: 4, layers: ['ground', 'hyoshigi'] },
  ],
  layers: [
    {
      kind: 'ostinato',
      name: 'ground',
      voice: 'koto',
      octave: -1,
      velocity: 0.38,
      bars: 2,
      notes: '0:2 3:1 2:1 | 0:4 |',
    },
    {
      kind: 'melody',
      name: 'koto',
      voice: 'koto',
      octave: 0,
      velocity: 0.6,
      bars: 4,
      form: 'ABCD',
      bend: 0.25,
      phrases: {
        A: ['3:1 3:1 4:2 | 3:1 4:1 5:1 4:0.5 3:0.5 | 2:1 3:0.5 2:0.5 1:1 0:1 | 0:4 |'],
        B: ['5:1.5 4:0.5 3:2 | 4:1 3:1 2:2 | 1:1 2:1 3:1 2:1 | 1:2 0:2 |'],
        C: ['-1:1 0:1 2:2 | 3:1 2:0.5 3:0.5 4:2 | 3:1 2:1 1:1 2:1 | 3:4 |'],
        D: ['2:2 1:1 0:1 | -1:2 -2:2 | -1:1 0:1 1:1 2:1 | 0:4 |'],
      },
    },
    {
      kind: 'melody',
      name: 'shakuhachi',
      voice: 'shakuhachi',
      octave: 0,
      velocity: 0.55,
      bars: 4,
      form: 'CABD',
      phrases: {
        A: ['3:3 r:1 | 4:2 3:2 | 2:4 | r:4 |'],
        B: ['1:3 r:1 | 2:2 1:1 0:1 | 0:4 | r:4 |'],
        C: ['5:4 | 4:2 3:2 | 3:3 r:1 | r:4 |'],
        D: ['2:2 3:2 | 1:4 | 0:3 r:1 | r:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'hyoshigi',
      stepsPerBeat: 1,
      bars: ['x...', '....', 'x..x', '....'],
      hits: { x: [hit('woodblock', 0.3)] },
    },
  ],
};

const samarkand: Theme = {
  city: 'samarkand',
  bpm: 92,
  beatsPerBar: 4,
  tonicHz: D3,
  scale: SCALES.buzruk,
  reverb: 0.32,
  level: 1,
  sections: [
    { bars: 4, layers: ['dutar', 'doira'] },
    { bars: 16, layers: ['dutar', 'doira', 'tanbur'] },
    { bars: 8, layers: ['dutar', 'nay', 'doira'] },
    { bars: 4, layers: ['dutar'] },
  ],
  layers: [
    {
      kind: 'ostinato',
      name: 'dutar',
      voice: 'oud',
      octave: -1,
      velocity: 0.42,
      bars: 2,
      notes:
        '0:1/2 0:1/2 4:1/2 0:1/2 3:1/2 0:1/2 2:1/2 0:1/2 | 0:1/2 0:1/2 4:1/2 0:1/2 5:1/2 4:1/2 3:1/2 2:1/2 |',
    },
    {
      kind: 'melody',
      name: 'tanbur',
      voice: 'kanun',
      octave: 0,
      velocity: 0.55,
      bars: 4,
      form: 'AABC',
      bend: 0.2,
      phrases: {
        A: ['4:1 5:0.5 4:0.5 3:1 4:1 | 2:1 3:1 2:0.5 1:0.5 0:1 | 1:1 2:1 3:1 4:1 | 3:2 2:2 |'],
        B: ['7:1 6:0.5 5:0.5 4:2 | 5:1 4:1 3:1 2:1 | 3:0.5 4:0.5 3:0.5 2:0.5 1:1 2:1 | 0:4 |'],
        C: ['2:1 4:1 5:1 7:1 | 6:2 5:2 | 4:1 3:1 2:1 1:1 | 0:4 |'],
      },
    },
    {
      kind: 'melody',
      name: 'nay',
      voice: 'ney',
      octave: 1,
      velocity: 0.45,
      bars: 4,
      form: 'AB',
      phrases: {
        A: ['4:3 r:1 | 5:1 4:1 3:2 | 2:3 r:1 | r:4 |'],
        B: ['3:2 4:2 | 2:2 1:2 | 0:3 r:1 | r:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'doira',
      stepsPerBeat: 2,
      bars: ['D.t.tD.t', 'D.t.D.tt'],
      hits: {
        D: [hit('frameLow', 0.55)],
        t: [hit('frameHigh', 0.3), hit('jingles', 0.14)],
      },
    },
  ],
};

const delft: Theme = {
  city: 'delft',
  bpm: 96,
  beatsPerBar: 4,
  tonicHz: G3,
  scale: SCALES.major,
  reverb: 0.42,
  level: 1.05,
  sections: [
    { bars: 4, layers: ['organ', 'bass'] },
    { bars: 16, layers: ['organ', 'bass', 'carillon'] },
    { bars: 8, layers: ['organ', 'bass', 'carillon', 'clock'] },
  ],
  layers: [
    {
      kind: 'ostinato',
      name: 'organ',
      voice: 'marimba',
      octave: 0,
      velocity: 0.32,
      bars: 2,
      notes:
        'r:1/2 2:1/2 4:1/2 2:1/2 r:1/2 2:1/2 4:1/2 2:1/2 | r:1/2 3:1/2 5:1/2 3:1/2 r:1/2 1:1/2 4:1/2 1:1/2 |',
    },
    {
      kind: 'ostinato',
      name: 'bass',
      voice: 'bass',
      octave: -1,
      velocity: 0.5,
      bars: 2,
      notes: '0:2 4:2 | 3:2 4:2 |',
    },
    {
      kind: 'melody',
      name: 'carillon',
      voice: 'bell',
      octave: 1,
      velocity: 0.42,
      bars: 4,
      form: 'ABAC',
      phrases: {
        A: ['4:1 4:1 5:1 6:1 | 7:2 6:1 5:1 | 4:1 5:1 4:1 2:1 | 4:4 |'],
        B: ['2:1 3:1 4:2 | 5:1 4:1 3:2 | 1:1 2:1 3:1 1:1 | 0:4 |'],
        C: ['7:1 6:1 5:1 4:1 | 5:1 6:1 7:2 | 6:1 4:1 5:1 3:1 | 4:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'clock',
      stepsPerBeat: 1,
      bars: ['x.x.', 'x.x.'],
      hits: { x: [hit('woodblock', 0.2)] },
    },
  ],
};

const jaipur: Theme = {
  city: 'jaipur',
  bpm: 80,
  beatsPerBar: 4,
  tonicHz: D3,
  scale: SCALES.bhairav,
  reverb: 0.36,
  level: 1.15,
  sections: [
    { bars: 4, layers: ['tanpura'] },
    { bars: 16, layers: ['tanpura', 'sitar', 'tabla'] },
    { bars: 8, layers: ['tanpura', 'bansuri', 'tabla'] },
    { bars: 4, layers: ['tanpura', 'sitar'] },
  ],
  layers: [
    {
      kind: 'drone',
      name: 'tanpura',
      voice: 'drone',
      octave: -1,
      velocity: 0.2,
      bars: 4,
      degrees: [0, 4],
    },
    {
      kind: 'melody',
      name: 'sitar',
      voice: 'kanun',
      octave: 0,
      velocity: 0.55,
      bars: 4,
      form: 'ABAC',
      bend: 0.35,
      phrases: {
        A: ['0:1 1:0.5 2:0.5 3:1 4:1 | 5:1 4:0.5 5:0.5 4:1 3:1 | 2:1 1:1 2:1 1:1 | 0:4 |'],
        B: ['4:1 5:1 6:1 7:1 | 6:1 5:1 4:2 | 3:1 4:0.5 3:0.5 2:1 1:1 | 1:2 0:2 |'],
        C: ['7:2 6:1 5:1 | 4:1 5:1 4:1 3:1 | 2:0.5 3:0.5 2:0.5 1:0.5 0:1 1:1 | 0:4 |'],
      },
    },
    {
      kind: 'melody',
      name: 'bansuri',
      voice: 'ney',
      octave: 1,
      velocity: 0.42,
      bars: 4,
      form: 'AB',
      phrases: {
        A: ['4:3 5:1 | 4:2 3:2 | 2:3 r:1 | r:4 |'],
        B: ['1:2 2:2 | 3:1 2:1 1:2 | 0:3 r:1 | r:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'tabla',
      stepsPerBeat: 2,
      bars: ['D.tkD.tk', 'D.tkt.tk'],
      hits: { D: [hit('dum', 0.5)], t: [hit('tek', 0.28)], k: [hit('ka', 0.2)] },
    },
  ],
};

const cairo: Theme = {
  city: 'cairo',
  bpm: 100,
  beatsPerBar: 4,
  tonicHz: D3,
  scale: SCALES.bayati,
  reverb: 0.34,
  level: 1.05,
  sections: [
    { bars: 4, layers: ['oud', 'darbuka'] },
    { bars: 16, layers: ['oud', 'darbuka', 'kanun', 'riq'] },
    { bars: 8, layers: ['oud', 'ney', 'darbuka'] },
    { bars: 4, layers: ['oud', 'kanun'] },
  ],
  layers: [
    {
      kind: 'ostinato',
      name: 'oud',
      voice: 'oud',
      octave: -1,
      velocity: 0.44,
      bars: 2,
      notes: '0:1 0:1/2 1:1/2 2:1 1:1/2 0:1/2 | 0:1 3:1/2 2:1/2 1:1 0:1 |',
    },
    {
      kind: 'melody',
      name: 'kanun',
      voice: 'kanun',
      octave: 0,
      velocity: 0.52,
      bars: 4,
      form: 'AABA',
      bend: 0.25,
      phrases: {
        A: ['2:1 3:0.5 2:0.5 1:1 2:1 | 3:1 4:1 3:0.5 2:0.5 1:1 | 2:1 1:0.5 0:0.5 1:2 | 0:4 |'],
        B: ['4:1 5:1 6:0.5 5:0.5 4:1 | 3:1 4:1 3:1 2:1 | 1:1 2:0.5 1:0.5 0:2 | 0:4 |'],
      },
    },
    {
      kind: 'melody',
      name: 'ney',
      voice: 'ney',
      octave: 1,
      velocity: 0.42,
      bars: 4,
      form: 'AB',
      bend: 0.3,
      phrases: {
        A: ['4:3 3:1 | 2:2 3:1 2:1 | 1:3 r:1 | r:4 |'],
        B: ['3:2 2:1 1:1 | 2:2 1:1 0:1 | 0:3 r:1 | r:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'darbuka',
      stepsPerBeat: 2,
      // Maqsum: dum tek . tek dum . tek .
      bars: ['DT.TD.T.', 'DTkTD.Tk'],
      hits: { D: [hit('dum', 0.55)], T: [hit('tek', 0.32)], k: [hit('ka', 0.18)] },
    },
    {
      kind: 'pattern',
      name: 'riq',
      stepsPerBeat: 2,
      bars: ['..j...j.', '..j.j.j.'],
      hits: { j: [hit('jingles', 0.18)] },
    },
  ],
};

const isfahan: Theme = {
  city: 'isfahan',
  bpm: 76,
  beatsPerBar: 3,
  tonicHz: E3,
  scale: SCALES.shur,
  reverb: 0.4,
  level: 1.05,
  sections: [
    { bars: 4, layers: ['setar', 'drone'] },
    { bars: 12, layers: ['setar', 'drone', 'santur', 'tombak'] },
    { bars: 12, layers: ['drone', 'ney', 'santur', 'tombak'] },
    { bars: 4, layers: ['setar', 'drone'] },
  ],
  layers: [
    {
      kind: 'drone',
      name: 'drone',
      voice: 'drone',
      octave: -1,
      velocity: 0.16,
      bars: 4,
      degrees: [0, 4],
    },
    {
      kind: 'ostinato',
      name: 'setar',
      voice: 'oud',
      octave: -1,
      velocity: 0.36,
      bars: 2,
      notes: '0:1/2 2:1/2 1:1/2 0:1/2 1:1 | 2:1/2 3:1/2 2:1/2 1:1/2 0:1 |',
    },
    {
      kind: 'melody',
      name: 'santur',
      voice: 'kanun',
      octave: 1,
      velocity: 0.46,
      bars: 4,
      form: 'ABAC',
      bend: 0.15,
      phrases: {
        A: ['2:0.5 3:0.5 2:0.5 1:0.5 2:1 | 3:1 4:1 3:1 | 2:0.5 1:0.5 2:1 1:1 | 0:3 |'],
        B: ['4:1 5:0.5 4:0.5 3:1 | 4:1 3:1 2:1 | 1:1 2:1 1:1 | 1:1 0:2 |'],
        C: ['5:1 6:1 5:1 | 4:0.5 5:0.5 4:1 3:1 | 2:1 3:0.5 2:0.5 1:1 | 0:3 |'],
      },
    },
    {
      kind: 'melody',
      name: 'ney',
      voice: 'ney',
      octave: 1,
      velocity: 0.44,
      bars: 4,
      form: 'AB',
      bend: 0.35,
      phrases: {
        A: ['3:2 2:1 | 3:3 | 2:1 1:1 2:1 | 1:3 |'],
        B: ['2:2 1:1 | 0:3 | 1:1 2:1 1:1 | 0:3 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'tombak',
      stepsPerBeat: 2,
      bars: ['D.tkt.', 'D.t.tk'],
      hits: { D: [hit('dum', 0.5)], t: [hit('tek', 0.28)], k: [hit('ka', 0.16)] },
    },
  ],
};

const cusco: Theme = {
  city: 'cusco',
  bpm: 108,
  beatsPerBar: 4,
  tonicHz: C3 * 1.5,
  scale: SCALES.andean,
  reverb: 0.3,
  level: 1,
  sections: [
    { bars: 4, layers: ['charango', 'bombo'] },
    { bars: 16, layers: ['charango', 'bombo', 'quena'] },
    { bars: 8, layers: ['charango', 'bombo', 'sikus', 'shakers'] },
    { bars: 4, layers: ['charango', 'quena'] },
  ],
  layers: [
    {
      kind: 'ostinato',
      name: 'charango',
      voice: 'guitar',
      octave: 0,
      velocity: 0.34,
      bars: 2,
      // A huayno strum: long, short-short.
      notes: '0:1 2:1/2 4:1/2 0:1 2:1/2 4:1/2 | 3:1 1:1/2 3:1/2 2:1 0:1/2 2:1/2 |',
    },
    {
      kind: 'melody',
      name: 'quena',
      voice: 'shakuhachi',
      octave: 1,
      velocity: 0.48,
      bars: 4,
      form: 'AABA',
      bend: 0.1,
      phrases: {
        A: ['4:1 3:0.5 2:0.5 3:1 2:1 | 1:1 2:0.5 1:0.5 0:2 | 1:1 2:1 3:1 4:1 | 2:4 |'],
        B: ['5:1 4:1 3:1 4:1 | 5:1.5 4:0.5 3:2 | 2:1 3:0.5 2:0.5 1:1 2:1 | 0:4 |'],
      },
    },
    {
      kind: 'melody',
      name: 'sikus',
      voice: 'ney',
      octave: 1,
      velocity: 0.38,
      bars: 4,
      form: 'AB',
      phrases: {
        A: ['2:1 2:1 3:1 2:1 | 1:2 0:2 | 1:1 1:1 2:1 1:1 | 0:4 |'],
        B: ['4:1 4:1 3:1 2:1 | 3:2 2:2 | 1:1 2:1 1:1 0:1 | 0:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'bombo',
      stepsPerBeat: 2,
      bars: ['D..dD.d.', 'D..dD.dd'],
      hits: { D: [hit('frameLow', 0.6)], d: [hit('frameLow', 0.3)] },
    },
    {
      kind: 'pattern',
      name: 'shakers',
      stepsPerBeat: 2,
      bars: ['.s.s.s.s', '.s.s.sss'],
      hits: { s: [hit('jingles', 0.12)] },
    },
  ],
};

const ravenna: Theme = {
  city: 'ravenna',
  bpm: 64,
  beatsPerBar: 4,
  tonicHz: D3,
  scale: SCALES.dorian,
  reverb: 0.55,
  level: 0.9,
  sections: [
    { bars: 4, layers: ['organum', 'harp'] },
    { bars: 16, layers: ['organum', 'harp', 'plainchant', 'bell'] },
    { bars: 8, layers: ['organum', 'plainchant'] },
  ],
  layers: [
    {
      kind: 'drone',
      name: 'organum',
      voice: 'drone',
      octave: 0,
      velocity: 0.34,
      bars: 4,
      // A bare fifth under the chant, as early part-singing held it.
      degrees: [0, 4],
    },
    {
      kind: 'ostinato',
      name: 'harp',
      voice: 'lyre',
      octave: 0,
      velocity: 0.26,
      bars: 2,
      notes: '0:1 4:1 7:1 4:1 | 3:1 5:1 7:1 5:1 |',
    },
    {
      kind: 'melody',
      name: 'plainchant',
      voice: 'chant',
      octave: 1,
      velocity: 0.5,
      bars: 4,
      form: 'ABAC',
      ornament: 0.08,
      phrases: {
        A: ['0:1 1:1 2:2 | 3:1 2:1 1:2 | 2:1 3:1 4:1 3:1 | 2:4 |'],
        B: ['4:1 5:1 4:2 | 3:1 4:1 2:2 | 1:1 2:1 3:1 2:1 | 1:4 |'],
        C: ['2:1 3:1 4:1 5:1 | 4:2 3:2 | 2:1 1:1 2:1 1:1 | 0:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'bell',
      stepsPerBeat: 1,
      bars: ['b...', '....', 'b...', '..b.'],
      hits: { b: [{ voice: 'bell', velocity: 0.22, degree: 0, octave: 1 }] },
    },
  ],
};

const granada: Theme = {
  city: 'granada',
  bpm: 96,
  beatsPerBar: 4,
  tonicHz: E3,
  scale: SCALES.phrygian,
  reverb: 0.3,
  level: 1,
  sections: [
    { bars: 4, layers: ['guitarra'] },
    { bars: 16, layers: ['guitarra', 'oud', 'palmas'] },
    { bars: 8, layers: ['guitarra', 'oud', 'palmas', 'darbuka'] },
    { bars: 4, layers: ['guitarra'] },
  ],
  layers: [
    {
      kind: 'chords',
      name: 'guitarra',
      voice: 'guitar',
      bassVoice: 'bass',
      octave: 0,
      velocity: 0.3,
      stepsPerBeat: 2,
      // The Andalusian cadence, walking down from the fourth chord to the home chord.
      progression: ['iv', 'III', 'II', 'I', 'iv', 'III', 'II', 'I'],
      chords: {
        iv: [5, 8, 12, 17],
        III: [3, 8, 12, 15],
        II: [1, 5, 8, 13],
        I: [0, 4, 7, 12],
      },
      patterns: ['B.DUD.DU', 'B.D.bDUD'],
    },
    {
      kind: 'melody',
      name: 'oud',
      voice: 'oud',
      octave: 1,
      velocity: 0.5,
      bars: 4,
      form: 'AABA',
      ornament: 0.2,
      phrases: {
        A: ['4:1 3:0.5 2:0.5 1:1 0:1 | 1:0.5 2:0.5 1:1 0:2 | 2:1 3:1 4:1 5:1 | 4:4 |'],
        B: ['6:1 5:1 4:1 3:1 | 4:1.5 3:0.5 2:2 | 3:1 2:0.5 1:0.5 2:1 1:1 | 0:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'palmas',
      stepsPerBeat: 2,
      bars: ['c..c..c.', '.c..c.c.'],
      hits: { c: [hit('clap', 0.22)] },
    },
    {
      kind: 'pattern',
      name: 'darbuka',
      stepsPerBeat: 2,
      bars: ['D.tkD.t.', 'D.tkt.tk'],
      hits: { D: [hit('dum', 0.4)], t: [hit('tek', 0.22)], k: [hit('ka', 0.14)] },
    },
  ],
};

const yogyakarta: Theme = {
  city: 'yogyakarta',
  bpm: 84,
  beatsPerBar: 4,
  tonicHz: D3,
  scale: SCALES.slendro,
  reverb: 0.4,
  level: 0.95,
  sections: [
    { bars: 4, layers: ['saron', 'gong'] },
    { bars: 16, layers: ['saron', 'bonang', 'gong', 'kendang'] },
    { bars: 8, layers: ['saron', 'suling', 'gong', 'kendang'] },
  ],
  layers: [
    {
      kind: 'ostinato',
      name: 'saron',
      voice: 'marimba',
      octave: 1,
      velocity: 0.34,
      bars: 4,
      // The balungan, the skeleton tune every gamelan part decorates.
      notes: '1:1 2:1 1:1 0:1 | 2:1 3:1 2:1 1:1 | 3:1 2:1 1:1 2:1 | 1:1 0:1 4:1 0:1 |',
    },
    {
      kind: 'ostinato',
      name: 'bonang',
      voice: 'bell',
      octave: 1,
      velocity: 0.18,
      bars: 2,
      notes:
        '1:1/2 2:1/2 1:1/2 2:1/2 3:1/2 2:1/2 3:1/2 2:1/2 | 0:1/2 1:1/2 0:1/2 1:1/2 2:1/2 1:1/2 2:1/2 1:1/2 |',
    },
    {
      kind: 'melody',
      name: 'suling',
      voice: 'ney',
      octave: 2,
      velocity: 0.32,
      bars: 4,
      form: 'AB',
      bend: 0.12,
      phrases: {
        A: ['3:2 2:1 1:1 | 2:3 1:1 | 0:1 1:1 2:1 3:1 | 2:4 |'],
        B: ['4:2 3:1 2:1 | 3:2 1:2 | 2:1 1:1 0:1 1:1 | 0:4 |'],
      },
    },
    {
      kind: 'pattern',
      name: 'gong',
      stepsPerBeat: 1,
      // The big gong closes every cycle; the small kempul marks the halves.
      bars: ['....', '..k.', '....', '...G'],
      hits: {
        G: [{ voice: 'bell', velocity: 0.34, degree: 0, octave: -1 }],
        k: [{ voice: 'bell', velocity: 0.18, degree: 3, octave: 0 }],
      },
    },
    {
      kind: 'pattern',
      name: 'kendang',
      stepsPerBeat: 2,
      bars: ['D..dD.t.', 'D.t.D.dt'],
      hits: { D: [hit('frameLow', 0.42)], d: [hit('frameLow', 0.24)], t: [hit('frameHigh', 0.16)] },
    },
  ],
};

export const THEMES: Readonly<Record<CityId, Theme>> = {
  troy,
  ephesus,
  byzantium,
  konya,
  ottoman,
  fez,
  lisbon,
  puebla,
  kyoto,
  samarkand,
  delft,
  jaipur,
  cairo,
  isfahan,
  cusco,
  ravenna,
  granada,
  yogyakarta,
};
