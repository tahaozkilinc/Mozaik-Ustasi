import type { Voice } from './score';

/** Plucked notes are rendered once per pitch at this rate and cached; it halves the memory. */
const PLUCK_RATE = 22050;
const PLUCK_CACHE_LIMIT = 160;
const SILENT = 0.0001;

export interface NoteSpec {
  /** Start, in context seconds. */
  readonly at: number;
  readonly hz: number;
  /** Written length in seconds; plucked and struck sounds may ring past it. */
  readonly seconds: number;
  readonly velocity: number;
  readonly bend?: boolean;
}

export interface Rig {
  readonly context: BaseAudioContext;
  /** Where every note of the current theme goes. */
  readonly out: AudioNode;
  readonly noise: AudioBuffer;
  readonly plucks: PluckCache;
}

interface PluckTone {
  /** 0..1: how much of the excitation's top end survives. */
  readonly brightness: number;
  /** Loss per trip round the string; lower dies faster. */
  readonly decay: number;
  /** 0.5 is the classic two-point average; nearer 1 keeps more highs ringing. */
  readonly blend: number;
  /** Seconds rendered (and the longest the note can ring). */
  readonly length: number;
}

const PLUCK_TONES = {
  lyre: { brightness: 0.45, decay: 0.997, blend: 0.55, length: 2.6 },
  oud: { brightness: 0.55, decay: 0.993, blend: 0.5, length: 1.6 },
  kanun: { brightness: 0.85, decay: 0.996, blend: 0.6, length: 1.8 },
  guembri: { brightness: 0.35, decay: 0.985, blend: 0.5, length: 0.9 },
  portuguese: { brightness: 0.9, decay: 0.996, blend: 0.65, length: 2 },
  guitar: { brightness: 0.5, decay: 0.994, blend: 0.52, length: 1.6 },
  bass: { brightness: 0.3, decay: 0.995, blend: 0.5, length: 1.6 },
  koto: { brightness: 0.8, decay: 0.998, blend: 0.6, length: 3 },
} as const satisfies Record<string, PluckTone>;
type PluckVoice = keyof typeof PLUCK_TONES;

/** Karplus-Strong strings, cached by instrument and pitch. */
export class PluckCache {
  private readonly buffers = new Map<string, { buffer: AudioBuffer; rate: number }>();

  get(
    context: BaseAudioContext,
    voice: PluckVoice,
    hz: number,
  ): { buffer: AudioBuffer; rate: number } {
    const key = `${voice}:${hz.toFixed(2)}`;
    let entry = this.buffers.get(key);
    if (!entry) {
      if (this.buffers.size >= PLUCK_CACHE_LIMIT) this.buffers.clear();
      entry = renderPluck(context, PLUCK_TONES[voice], hz);
      this.buffers.set(key, entry);
    }
    return entry;
  }

  clear(): void {
    this.buffers.clear();
  }
}

/**
 * Renders a string at a whole-sample period, then reports the playback rate that brings it
 * to the exact pitch, so quarter tones are as precise as any other note.
 */
function renderPluck(
  context: BaseAudioContext,
  tone: PluckTone,
  hz: number,
): { buffer: AudioBuffer; rate: number } {
  const period = Math.max(4, Math.round(PLUCK_RATE / hz));
  const length = Math.ceil(tone.length * PLUCK_RATE);
  const buffer = context.createBuffer(1, length, PLUCK_RATE);
  const out = buffer.getChannelData(0);
  const ring = new Float32Array(period);
  let smooth = 0;
  let mean = 0;
  for (let i = 0; i < period; i++) {
    smooth += tone.brightness * (Math.random() * 2 - 1 - smooth);
    ring[i] = smooth;
    mean += smooth;
  }
  mean /= period;
  let peak = 0;
  for (let i = 0; i < period; i++) {
    ring[i] = (ring[i] as number) - mean;
    peak = Math.max(peak, Math.abs(ring[i] as number));
  }
  const scale = peak > 0 ? 0.9 / peak : 0;
  for (let i = 0; i < period; i++) ring[i] = (ring[i] as number) * scale;

  let index = 0;
  for (let n = 0; n < length; n++) {
    const current = ring[index] as number;
    const next = ring[(index + 1) % period] as number;
    out[n] = current;
    ring[index] = tone.decay * (tone.blend * current + (1 - tone.blend) * next);
    index = (index + 1) % period;
  }
  // Each new sample mixes the one leaving the loop with the one after it, which shortens
  // the loop by (1 - blend) samples; correct for it so the note lands on pitch.
  const natural = PLUCK_RATE / (period - (1 - tone.blend));
  return { buffer, rate: hz / natural };
}

function envelope(
  rig: Rig,
  at: number,
  peak: number,
  attack: number,
  hold: number,
  release: number,
): GainNode {
  const gain = rig.context.createGain();
  gain.gain.setValueAtTime(SILENT, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, SILENT * 2), at + attack);
  gain.gain.setValueAtTime(Math.max(peak, SILENT * 2), at + attack + hold);
  gain.gain.exponentialRampToValueAtTime(SILENT, at + attack + hold + release);
  return gain;
}

function filter(
  rig: Rig,
  type: BiquadFilterType,
  frequency: number,
  q = 0.7,
  gainDb = 0,
): BiquadFilterNode {
  const node = rig.context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  node.gain.value = gainDb;
  return node;
}

function chain(...nodes: AudioNode[]): void {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i]!.connect(nodes[i + 1]!);
}

function pluck(
  rig: Rig,
  voice: PluckVoice,
  note: NoteSpec,
  ring: number,
  shape: AudioNode[] = [],
  detune = 0,
): void {
  const { buffer, rate } = rig.plucks.get(rig.context, voice, note.hz);
  const source = rig.context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.setValueAtTime(rate * 2 ** (detune / 1200), note.at);
  if (note.bend) {
    // Koto oshide: press the string behind the bridge to lift the note a semitone.
    const lift = note.at + Math.min(0.35, note.seconds * 0.4);
    source.playbackRate.setValueAtTime(rate, lift);
    source.playbackRate.linearRampToValueAtTime(rate * 2 ** (100 / 1200), lift + 0.18);
  }
  const stop = Math.min(buffer.duration / rate, note.seconds + ring);
  const gain = rig.context.createGain();
  gain.gain.setValueAtTime(note.velocity, note.at);
  gain.gain.setValueAtTime(note.velocity, note.at + Math.max(0.01, stop - 0.06));
  gain.gain.exponentialRampToValueAtTime(SILENT, note.at + stop);
  chain(source, ...shape, gain, rig.out);
  source.start(note.at);
  source.stop(note.at + stop + 0.02);
}

/** Pitch glide and slowly widening vibrato, shared by the breathy winds and voices. */
function voiced(
  rig: Rig,
  note: NoteSpec,
  type: OscillatorType,
  vibratoHz: number,
  vibratoCents: number,
  scoopCents: number,
): { source: OscillatorNode; stop: number } {
  const ctx = rig.context;
  const source = ctx.createOscillator();
  source.type = type;
  const start = note.hz * 2 ** (-scoopCents / 1200);
  source.frequency.setValueAtTime(start, note.at);
  source.frequency.exponentialRampToValueAtTime(note.hz, note.at + 0.16);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = vibratoHz;
  const depth = ctx.createGain();
  const cents = note.hz * (2 ** (vibratoCents / 1200) - 1);
  depth.gain.setValueAtTime(0, note.at);
  depth.gain.linearRampToValueAtTime(0, note.at + note.seconds * 0.35);
  depth.gain.linearRampToValueAtTime(cents, note.at + Math.max(0.4, note.seconds));
  lfo.connect(depth).connect(source.frequency);
  const stop = note.at + note.seconds + 0.6;
  source.start(note.at);
  lfo.start(note.at);
  source.stop(stop);
  lfo.stop(stop);
  return { source, stop };
}

function breath(rig: Rig, note: NoteSpec, centre: number, q: number, level: number): void {
  const source = rig.context.createBufferSource();
  source.buffer = rig.noise;
  source.loop = true;
  const env = envelope(rig, note.at, note.velocity * level, 0.08, note.seconds * 0.6, 0.3);
  chain(source, filter(rig, 'bandpass', centre, q), env, rig.out);
  source.start(note.at, Math.random() * 0.4);
  source.stop(note.at + note.seconds + 0.5);
}

function wind(
  rig: Rig,
  note: NoteSpec,
  options: { noise: number; scoop: number; vibrato: number; attack: number },
): void {
  const { source } = voiced(rig, note, 'triangle', 4.8, options.vibrato, options.scoop);
  const soft = filter(rig, 'lowpass', note.hz * 3, 0.5);
  const hold = Math.max(0, note.seconds - options.attack);
  const env = envelope(rig, note.at, note.velocity * 0.55, options.attack, hold, 0.35);
  chain(source, soft, env, rig.out);
  breath(rig, note, note.hz * 2, 1.2, options.noise);
}

function reed(rig: Rig, note: NoteSpec): void {
  const { source } = voiced(rig, note, 'sawtooth', 5.5, 12, 20);
  const attack = Math.min(0.12, note.seconds * 0.3);
  const hold = Math.max(0, note.seconds - attack);
  const env = envelope(rig, note.at, note.velocity * 0.22, attack, hold, 0.18);
  chain(
    source,
    filter(rig, 'lowpass', Math.min(5200, note.hz * 6), 0.8),
    filter(rig, 'peaking', 1400, 1.2, 7),
    env,
    rig.out,
  );
}

const VOWELS = {
  a: [
    [730, 1, 5],
    [1090, 0.55, 7],
    [2440, 0.25, 9],
  ],
  o: [
    [450, 1, 5],
    [800, 0.5, 6],
    [2830, 0.15, 9],
  ],
} as const;

function sung(rig: Rig, note: NoteSpec, vowel: keyof typeof VOWELS, attack: number): void {
  const ctx = rig.context;
  const { source } = voiced(rig, note, 'sawtooth', 5.2, vowel === 'a' ? 18 : 6, 25);
  const hold = Math.max(0, note.seconds - attack);
  const env = envelope(rig, note.at, note.velocity, attack, hold, Math.min(1.2, attack + 0.3));
  const mix = ctx.createGain();
  mix.gain.value = 1.6;
  for (const [hz, level, q] of VOWELS[vowel]) {
    const band = filter(rig, 'bandpass', hz, q);
    const amount = ctx.createGain();
    amount.gain.value = level;
    chain(source, band, amount, mix);
  }
  chain(mix, env, rig.out);
}

function drone(rig: Rig, note: NoteSpec): void {
  const ctx = rig.context;
  const env = envelope(rig, note.at, note.velocity * 0.2, 1.8, Math.max(0, note.seconds - 3), 1.6);
  const tone = filter(rig, 'lowpass', 900, 0.6);
  chain(tone, env, rig.out);
  for (const cents of [-4, 4]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = note.hz * 2 ** (cents / 1200);
    osc.connect(tone);
    osc.start(note.at);
    osc.stop(note.at + note.seconds + 0.2);
  }
}

function partial(
  rig: Rig,
  at: number,
  hz: number,
  level: number,
  decay: number,
  type: OscillatorType = 'sine',
): void {
  const osc = rig.context.createOscillator();
  osc.type = type;
  osc.frequency.value = hz;
  const env = envelope(rig, at, level, 0.003, 0, decay);
  chain(osc, env, rig.out);
  osc.start(at);
  osc.stop(at + decay + 0.05);
}

function marimba(rig: Rig, note: NoteSpec): void {
  const decay = Math.min(0.9, 0.5 * (392 / note.hz) ** 0.5 + 0.15);
  partial(rig, note.at, note.hz, note.velocity * 0.55, decay);
  partial(rig, note.at, note.hz * 3.93, note.velocity * 0.12, decay * 0.18);
  noiseHit(rig, note.at, 'bandpass', 2600, 1.5, note.velocity * 0.08, 0.012);
}

function bell(rig: Rig, note: NoteSpec): void {
  const partials: readonly (readonly [number, number, number])[] = [
    [0.5, 0.35, 4.5],
    [1, 0.6, 3.5],
    [1.19, 0.3, 2.6],
    [1.5, 0.22, 2.2],
    [2, 0.25, 1.8],
    [2.74, 0.12, 1.2],
    [3.76, 0.06, 0.8],
  ];
  for (const [ratio, level, decay] of partials) {
    partial(rig, note.at, note.hz * ratio, note.velocity * level, decay);
  }
}

function noiseHit(
  rig: Rig,
  at: number,
  type: BiquadFilterType,
  hz: number,
  q: number,
  level: number,
  decay: number,
): void {
  const source = rig.context.createBufferSource();
  source.buffer = rig.noise;
  const env = envelope(rig, at, level, 0.001, 0, decay);
  chain(source, filter(rig, type, hz, q), env, rig.out);
  source.start(at, Math.random() * 0.3);
  source.stop(at + decay + 0.05);
}

function thump(
  rig: Rig,
  at: number,
  fromHz: number,
  toHz: number,
  level: number,
  decay: number,
): void {
  const osc = rig.context.createOscillator();
  osc.frequency.setValueAtTime(fromHz, at);
  osc.frequency.exponentialRampToValueAtTime(toHz, at + Math.min(0.12, decay * 0.5));
  const env = envelope(rig, at, level, 0.002, 0, decay);
  chain(osc, env, rig.out);
  osc.start(at);
  osc.stop(at + decay + 0.05);
}

function strike(rig: Rig, voice: Voice, note: NoteSpec): void {
  const { at, velocity: v } = note;
  switch (voice) {
    case 'frameLow':
      thump(rig, at, 120, 68, v * 0.9, 0.45);
      noiseHit(rig, at, 'lowpass', 400, 0.7, v * 0.25, 0.08);
      break;
    case 'frameHigh':
      noiseHit(rig, at, 'bandpass', 1900, 1.2, v * 0.6, 0.07);
      thump(rig, at, 360, 300, v * 0.25, 0.06);
      break;
    case 'jingles':
      for (const offset of [0, 0.009, 0.019]) {
        noiseHit(rig, at + offset, 'highpass', 6500, 0.8, v * 0.35, 0.2);
      }
      break;
    case 'dum':
      thump(rig, at, 150, 78, v, 0.34);
      noiseHit(rig, at, 'bandpass', 900, 1, v * 0.15, 0.03);
      break;
    case 'tek':
      noiseHit(rig, at, 'bandpass', 4000, 2, v * 0.8, 0.045);
      thump(rig, at, 900, 620, v * 0.25, 0.035);
      break;
    case 'ka':
      noiseHit(rig, at, 'bandpass', 3000, 2, v * 0.6, 0.035);
      break;
    case 'qraqeb':
      noiseHit(rig, at, 'bandpass', 4600, 1.5, v * 0.7, 0.06);
      noiseHit(rig, at + 0.012, 'highpass', 7000, 0.7, v * 0.45, 0.05);
      partial(rig, at, 3150, v * 0.05, 0.05);
      partial(rig, at, 4730, v * 0.04, 0.04);
      break;
    case 'clap':
      for (const offset of [0, 0.011, 0.023]) {
        noiseHit(rig, at + offset, 'bandpass', 1200, 1, v * 0.7, 0.025);
      }
      noiseHit(rig, at + 0.03, 'bandpass', 1100, 0.8, v * 0.35, 0.12);
      break;
    case 'crotales':
      partial(rig, at, 2700, v * 0.25, 1.4);
      partial(rig, at, 4320, v * 0.14, 1);
      partial(rig, at, 6480, v * 0.08, 0.7);
      break;
    case 'woodblock':
      noiseHit(rig, at, 'bandpass', 2300, 6, v * 1.2, 0.04);
      partial(rig, at, 1250, v * 0.3, 0.06);
      break;
    case 'stomp':
      thump(rig, at, 95, 60, v * 0.8, 0.13);
      noiseHit(rig, at, 'lowpass', 900, 0.7, v * 0.4, 0.05);
      break;
    default:
      break;
  }
}

/** Plays one note on one instrument. */
export function playVoice(rig: Rig, voice: Voice, note: NoteSpec): void {
  switch (voice) {
    case 'lyre':
      pluck(rig, 'lyre', note, 1.6, [filter(rig, 'lowpass', 3500)]);
      break;
    case 'oud':
      pluck(rig, 'oud', note, 0.5, [
        filter(rig, 'peaking', 220, 1, 5),
        filter(rig, 'lowpass', 2600, 0.8),
      ]);
      break;
    case 'kanun':
      pluck(rig, 'kanun', note, 0.6, [filter(rig, 'highpass', 220)]);
      break;
    case 'guembri':
      pluck(rig, 'guembri', note, 0.1, [
        filter(rig, 'lowpass', 1100, 1.4),
        filter(rig, 'peaking', 140, 1, 6),
      ]);
      thump(rig, note.at, note.hz * 1.5, note.hz, note.velocity * 0.35, 0.12);
      break;
    case 'portuguese':
      // Doubled courses: two strings a few cents apart give the guitarra its shimmer.
      pluck(rig, 'portuguese', { ...note, velocity: note.velocity * 0.6 }, 0.7, [
        filter(rig, 'highpass', 180),
      ]);
      pluck(rig, 'portuguese', { ...note, velocity: note.velocity * 0.5 }, 0.7, [], 5);
      break;
    case 'guitar':
      pluck(rig, 'guitar', note, 0.35, [filter(rig, 'lowpass', 2800)]);
      break;
    case 'bass':
      pluck(rig, 'bass', note, 0.25, [filter(rig, 'lowpass', 900)]);
      break;
    case 'koto':
      pluck(rig, 'koto', note, 2, [filter(rig, 'peaking', 1500, 1, 3)]);
      break;
    case 'ney':
      wind(rig, note, { noise: 0.35, scoop: 40, vibrato: 10, attack: 0.22 });
      break;
    case 'shakuhachi':
      wind(rig, note, { noise: 0.5, scoop: 80, vibrato: 18, attack: 0.18 });
      break;
    case 'reed':
      reed(rig, note);
      break;
    case 'chant':
      sung(rig, note, 'a', 0.18);
      break;
    case 'ison':
      sung(rig, note, 'o', 1.4);
      break;
    case 'drone':
      drone(rig, note);
      break;
    case 'marimba':
      marimba(rig, note);
      break;
    case 'bell':
      bell(rig, note);
      break;
    default:
      strike(rig, voice, note);
  }
}

/** Half a second of white noise, shared by every breathy or percussive sound. */
export function createNoise(context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.5), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A plain stereo room: decaying noise, a little darker in the tail. */
export function createRoom(context: BaseAudioContext, seconds = 2.4): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const progress = i / length;
      const tone = 0.9 - progress * 0.75;
      smooth += tone * (Math.random() * 2 - 1 - smooth);
      data[i] = smooth * (1 - progress) ** 2.4;
    }
  }
  return buffer;
}
