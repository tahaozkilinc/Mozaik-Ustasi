import type { CityId } from '../../../core/meta';
import { composeBar } from './composer';
import { createNoise, createRoom, PluckCache, playVoice, type Rig } from './instruments';
import { secondsPerBeat, type Theme } from './score';
import { THEMES } from './themes';

/** Music sits under the sound effects, as a soft bed rather than a tune in front. */
const MUSIC_VOLUME = 0.26;
/** The music is rolled off above this: plucks and bells keep their shape, not their edge. */
const MUSIC_WARM_HZ = 2600;
/**
 * Bright percussion (jingles, rattles, claps, cymbals, high frame-drum strokes) is what tires
 * the ear over a long session; it plays at this share of its written strength.
 */
const PERCUSSION_SHARE = 0.45;
const PERCUSSION = new Set([
  'frameHigh',
  'jingles',
  'tek',
  'ka',
  'qraqeb',
  'clap',
  'crotales',
  'woodblock',
  'stomp',
]);
/** The settings volume the mix was balanced at. */
const TUNED_VOLUME = 0.8;
/** Bars are scheduled this far ahead of the clock, so a busy main thread never stutters. */
const LOOKAHEAD_SECONDS = 0.8;
const TICK_MS = 200;
const FADE_IN_SECONDS = 1.5;
const FADE_OUT_SECONDS = 1.4;
/** Small timing drift that keeps plucked parts from sounding machine-made. */
const HUMANIZE_SECONDS = 0.012;

interface Run {
  readonly theme: Theme;
  readonly bus: GainNode;
  readonly send: GainNode;
  readonly seed: number;
  bar: number;
  barStart: number;
}

/**
 * Background music for each city, composed live from the themes in themes.ts. Nothing is
 * downloaded: every note is synthesised, so it works offline and costs no install size.
 */
export class MusicService {
  private context: BaseAudioContext | null = null;
  private output: GainNode | null = null;
  private room: ConvolverNode | null = null;
  private noise: AudioBuffer | null = null;
  private readonly plucks = new PluckCache();
  private enabled = true;
  private volume = TUNED_VOLUME;
  private hidden = false;
  private wanted: CityId | null = null;
  private run: Run | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  /** Connects to the shared audio graph once the browser allows sound. Idempotent. */
  attach(context: BaseAudioContext, destination: AudioNode): void {
    if (this.context) return;
    this.context = context;
    this.noise = createNoise(context);
    this.output = context.createGain();
    this.output.gain.value = MUSIC_VOLUME * this.level;
    const warm = context.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = MUSIC_WARM_HZ;
    warm.Q.value = 0.5;
    this.output.connect(warm).connect(destination);
    this.room = context.createConvolver();
    this.room.buffer = createRoom(context);
    this.room.connect(this.output);
    this.sync();
  }

  /** Leaves the current audio graph (it is being rebuilt); attach() joins the new one. */
  detach(): void {
    this.stopRun();
    this.output?.disconnect();
    this.room?.disconnect();
    this.context = null;
    this.output = null;
    this.room = null;
    this.noise = null;
  }

  /** 0..1 from the settings; the default 0.8 plays at the volume the mix was tuned at. */
  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    const node = this.output;
    if (node) node.gain.setTargetAtTime(MUSIC_VOLUME * this.level, node.context.currentTime, 0.03);
  }

  private get level(): number {
    return this.volume / TUNED_VOLUME;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.sync();
  }

  /** Pauses while the app is in the background, then picks up with a fresh bar. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.sync();
  }

  /** Asks for a city's theme; a different theme cross-fades in, the same one carries on. */
  play(city: CityId): void {
    this.wanted = city;
    this.sync();
  }

  get playing(): CityId | null {
    return this.run?.theme.city ?? null;
  }

  private sync(): void {
    const context = this.context;
    const shouldPlay = this.enabled && !this.hidden && this.wanted !== null && context !== null;
    if (!shouldPlay) {
      this.stopRun();
      return;
    }
    if (this.run?.theme.city === this.wanted) return;
    this.stopRun();
    this.startRun(THEMES[this.wanted as CityId]);
  }

  private startRun(theme: Theme): void {
    const context = this.context as BaseAudioContext;
    const now = context.currentTime;
    const bus = context.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.exponentialRampToValueAtTime(theme.level, now + FADE_IN_SECONDS);
    bus.connect(this.output as GainNode);
    const send = context.createGain();
    send.gain.value = theme.reverb;
    bus.connect(send).connect(this.room as ConvolverNode);
    this.plucks.clear();
    this.run = {
      theme,
      bus,
      send,
      seed: Math.floor(Math.random() * 2 ** 31),
      bar: 0,
      barStart: now + 0.1,
    };
    this.tick();
    this.timer ??= setInterval(() => this.tick(), TICK_MS);
  }

  private stopRun(): void {
    const run = this.run;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (!run || !this.context) return;
    this.run = null;
    const now = this.context.currentTime;
    run.bus.gain.cancelScheduledValues(now);
    run.bus.gain.setValueAtTime(Math.max(run.bus.gain.value, 0.0001), now);
    run.bus.gain.exponentialRampToValueAtTime(0.0001, now + FADE_OUT_SECONDS);
    setTimeout(
      () => {
        run.bus.disconnect();
        run.send.disconnect();
      },
      (FADE_OUT_SECONDS + 0.2) * 1000,
    );
  }

  private tick(): void {
    const run = this.run;
    const context = this.context;
    if (!run || !context) return;
    // After a long stall (a suspended context, a frozen tab) skip ahead instead of
    // cramming every missed bar into the same instant.
    if (run.barStart < context.currentTime - 1) run.barStart = context.currentTime + 0.05;
    while (run.barStart < context.currentTime + LOOKAHEAD_SECONDS) {
      scheduleBar(this.rig(run.bus), run.theme, run.bar, run.seed, run.barStart);
      run.barStart += run.theme.beatsPerBar * secondsPerBeat(run.theme);
      run.bar++;
    }
  }

  private rig(out: AudioNode): Rig {
    return {
      context: this.context as BaseAudioContext,
      out,
      noise: this.noise as AudioBuffer,
      plucks: this.plucks,
    };
  }
}

/** Turns one composed bar into sound starting at `start` (context seconds). */
export function scheduleBar(rig: Rig, theme: Theme, bar: number, seed: number, start: number) {
  const beat = secondsPerBeat(theme);
  for (const event of composeBar(theme, bar, seed)) {
    const drift = event.voice === 'drone' || event.voice === 'ison' ? 0 : HUMANIZE_SECONDS;
    playVoice(rig, event.voice, {
      at: Math.max(start, start + event.beat * beat + (Math.random() - 0.5) * drift),
      hz: event.hz,
      seconds: event.beats * beat,
      velocity: PERCUSSION.has(event.voice) ? event.velocity * PERCUSSION_SHARE : event.velocity,
      ...(event.bend ? { bend: true } : {}),
    });
  }
}

/**
 * Renders some bars of a theme without a speaker, for checks in a real browser: the
 * caller gets the samples and can measure loudness and look for silence or clipping.
 */
export async function renderTheme(city: CityId, fromBar: number, bars: number, sampleRate = 22050) {
  const theme = THEMES[city];
  const seconds = bars * theme.beatsPerBar * secondsPerBeat(theme) + 2;
  const context = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const output = context.createGain();
  output.gain.value = MUSIC_VOLUME * theme.level;
  output.connect(context.destination);
  const room = context.createConvolver();
  room.buffer = createRoom(context);
  room.connect(output);
  const send = context.createGain();
  send.gain.value = theme.reverb;
  const bus = context.createGain();
  bus.connect(output);
  bus.connect(send).connect(room);
  const rig: Rig = { context, out: bus, noise: createNoise(context), plucks: new PluckCache() };
  const barSeconds = theme.beatsPerBar * secondsPerBeat(theme);
  for (let i = 0; i < bars; i++) scheduleBar(rig, theme, fromBar + i, 1234, i * barSeconds);
  return context.startRendering();
}
