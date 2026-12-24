import { INTRO_TIMING } from './intro';
import { TULIP } from './logoMosaic';

/**
 * The intro's sound, written as a score so it can be checked without a speaker: a soft
 * swell as the sky opens, one glassy note per diagonal of tiles as they land (climbing a
 * Hicaz scale, the same colour as the win flourish), a warm chord as the name rises, a
 * bell as the glint crosses the tulip and a low stone knock under the rule.
 */
export interface IntroNote {
  /** Seconds from the start of the intro. */
  readonly at: number;
  readonly hz: number;
  readonly duration: number;
  readonly type: OscillatorType;
  readonly peak: number;
  /** Seconds to reach the peak; short for plucks, long for the swell. */
  readonly attack: number;
}

const D3 = 146.83;
const HICAZ = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19, 20, 22, 24];
/** Tiles overshoot and settle; they read as "landed" this long into their animation. */
const LAND_MS = 170;

const step = (semitones: number): number => D3 * 2 ** (semitones / 12);

export function introScore(): IntroNote[] {
  const notes: IntroNote[] = [];
  const ms = (value: number): number => value / 1000;

  // The sky: a low open fifth that breathes in.
  notes.push({ at: 0, hz: step(0), duration: 1.6, type: 'sine', peak: 0.16, attack: 0.45 });
  notes.push({ at: 0.05, hz: step(7), duration: 1.5, type: 'sine', peak: 0.1, attack: 0.5 });

  // One note per diagonal of tiles, rising as the tulip fills in from its corner.
  const diagonals = TULIP.length * 2 - 1;
  for (let d = 0; d < diagonals; d++) {
    const at = ms(INTRO_TIMING.tiles + d * INTRO_TIMING.tileStep + LAND_MS);
    const hz = step(12 + (HICAZ[d] ?? 24));
    notes.push({ at, hz, duration: 0.22, type: 'triangle', peak: 0.13, attack: 0.004 });
    notes.push({ at, hz: hz * 2, duration: 0.12, type: 'sine', peak: 0.05, attack: 0.002 });
  }

  // The name rises on a warm D major chord with the Hicaz second as a passing colour.
  const word = ms(INTRO_TIMING.word + 60);
  [0, 7, 12, 16, 19].forEach((semitones, i) => {
    notes.push({
      at: word + i * 0.035,
      hz: step(12 + semitones),
      duration: 1.25,
      type: i < 2 ? 'triangle' : 'sine',
      peak: i < 2 ? 0.1 : 0.08,
      attack: 0.02,
    });
  });

  // The glint: two bell partials high above.
  const glint = ms(INTRO_TIMING.glint + 120);
  notes.push({ at: glint, hz: step(36), duration: 0.9, type: 'sine', peak: 0.06, attack: 0.003 });
  notes.push({
    at: glint + 0.09,
    hz: step(43),
    duration: 0.7,
    type: 'sine',
    peak: 0.04,
    attack: 0.003,
  });

  // The rule settles: a soft low knock, stone on stone.
  const rule = ms(INTRO_TIMING.rule);
  notes.push({ at: rule, hz: step(-12), duration: 0.55, type: 'sine', peak: 0.2, attack: 0.008 });
  return notes;
}

export interface IntroSound {
  /** Fades out at once, for a tap that skips the intro. */
  stop(): void;
}

/**
 * Plays the score through its own short-lived audio context. Phones (the app's web view)
 * may play sound before the first touch; a browser that will not is simply silent, since a
 * late start would be out of step with the picture.
 */
export function playIntroSound(volume: number): IntroSound | null {
  const Ctor = (window as { AudioContext?: typeof AudioContext }).AudioContext;
  if (!Ctor || volume <= 0) return null;
  let context: AudioContext;
  try {
    context = new Ctor();
  } catch {
    return null;
  }
  const master = context.createGain();
  master.gain.value = 0.75 * volume;
  master.connect(context.destination);
  const startedAt = performance.now();
  let stopped = false;

  const close = (): void => {
    if (context.state !== 'closed') void context.close().catch(() => undefined);
  };

  const begin = (): void => {
    if (stopped) return;
    // More than a beat late and the notes would trail the tiles: stay quiet instead.
    const late = (performance.now() - startedAt) / 1000;
    if (late > 0.25) {
      close();
      return;
    }
    const zero = context.currentTime - late;
    for (const note of introScore()) {
      const at = zero + note.at;
      if (at < context.currentTime) continue;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.hz, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(note.peak, at + note.attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + note.duration);
      osc.connect(gain).connect(master);
      osc.start(at);
      osc.stop(at + note.duration + 0.05);
    }
    window.setTimeout(close, INTRO_TIMING.leave + INTRO_TIMING.fade + 600 - late * 1000);
  };

  if (context.state === 'running') begin();
  else void context.resume().then(begin, close);

  return {
    stop(): void {
      if (stopped) return;
      stopped = true;
      const now = context.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 0.25);
      window.setTimeout(close, 400);
    },
  };
}
