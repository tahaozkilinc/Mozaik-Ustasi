import { discardAudioContext, sharedAudioContext, wakeAudio } from './context';

export type SoundCue =
  'tap' | 'land' | 'triple' | 'combo' | 'danger' | 'paint' | 'win' | 'fail' | 'button' | 'booster';

const MASTER_VOLUME = 0.4;
/** Everything above this is rolled off, so no sound is sharp or tinny. */
const WARM_HZ = 3200;
/** The settings volume the mix was balanced at. */
const TUNED_VOLUME = 0.8;
const PAINT_MIN_INTERVAL_MS = 45;

/** Hicaz-flavoured steps (semitones above D) for the win flourish. */
const HICAZ_STEPS = [0, 1, 4, 5, 7, 8, 10, 12];
const D4_HZ = 293.66;

const semitone = (base: number, steps: number): number => base * 2 ** (steps / 12);

/**
 * Every sound is synthesised with WebAudio: no files to ship or cache. The context is
 * created on the first user gesture because browsers keep audio muted until then.
 */
export class AudioService {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private mix: AudioNode | null = null;
  private noise: AudioBuffer | null = null;
  private enabled = true;
  private volume = TUNED_VOLUME;
  private lastPaint = 0;

  /** 0..1 from the settings; the default 0.8 plays at the volume the mix was tuned at. */
  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    const node = this.master;
    if (node) node.gain.setTargetAtTime(MASTER_VOLUME * this.level, node.context.currentTime, 0.03);
  }

  private get level(): number {
    return this.volume / TUNED_VOLUME;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Builds the sound graph on the app's audio context the first time, and wakes the context
   * every time after: a touch, the app coming back to the front. A context left stopped by
   * the system (iOS 'interrupted' after a call or a notification) would otherwise stay silent.
   */
  unlock(): void {
    if (this.context) {
      wakeAudio(this.context);
      return;
    }
    const context = sharedAudioContext();
    if (!context) return;
    wakeAudio(context);
    const compressor = context.createDynamicsCompressor();
    const master = context.createGain();
    master.gain.value = MASTER_VOLUME * this.level;
    const warm = context.createBiquadFilter();
    warm.type = 'lowpass';
    warm.frequency.value = WARM_HZ;
    warm.Q.value = 0.5;
    master.connect(warm).connect(compressor).connect(context.destination);
    this.context = context;
    this.master = master;
    this.mix = compressor;
    this.noise = this.createNoise(context);
  }

  /**
   * Throws the sound graph away and builds it again on a new context: used when the app
   * comes back from the background on a phone, where the old one may have gone silent.
   * Does nothing if sound never started.
   */
  rebuild(): void {
    if (!this.context) return;
    this.master?.disconnect();
    this.mix?.disconnect();
    this.context = null;
    this.master = null;
    this.mix = null;
    discardAudioContext();
    this.unlock();
  }

  /** Wakes the context if sound has started before; never creates one without a touch. */
  wakeIfStarted(): void {
    if (this.context) wakeAudio(this.context);
  }

  /** The running context and the shared mix bus, so music can join the same output. */
  get graph(): { context: AudioContext; input: AudioNode } | null {
    return this.context && this.mix ? { context: this.context, input: this.mix } : null;
  }

  /** `strength` raises the combo chime a step per link in the chain. */
  play(cue: SoundCue, strength = 0): void {
    const context = this.context;
    if (!this.enabled || !context || !this.master) return;
    if (context.state !== 'running') {
      // Stopped by the system since the last sound: ask for it back; this one is skipped.
      wakeAudio(context);
      return;
    }
    const t = context.currentTime;
    // Soft and round on purpose: sine and triangle tones with gentle onsets, wooden taps
    // instead of bright clicks, nothing above the warm filter on the master bus.
    switch (cue) {
      case 'tap':
        this.click(t, 900, 0.05, 0.12);
        this.tone(t, 520, 0.09, 'sine', 0.2);
        break;
      case 'land':
        this.click(t, 600, 0.05, 0.1);
        this.tone(t, 330, 0.1, 'sine', 0.2);
        break;
      case 'triple':
        [523, 659, 784].forEach((hz, i) => this.tone(t + i * 0.06, hz, 0.24, 'sine', 0.17));
        this.tone(t + 0.18, 1046, 0.4, 'sine', 0.07);
        break;
      case 'combo': {
        // The triple chime climbs the Hicaz scale a step per link, so a run sounds like one.
        const lift = HICAZ_STEPS[Math.min(HICAZ_STEPS.length - 1, Math.max(0, strength - 1))] ?? 0;
        [0, 4, 7, 12].forEach((step, i) =>
          this.tone(t + i * 0.055, semitone(523, step + lift), 0.24, 'sine', 0.16),
        );
        this.tone(t + 0.22, semitone(1046, lift), 0.45, 'sine', 0.06);
        break;
      }
      case 'danger':
        this.tone(t, 110, 0.22, 'sine', 0.24);
        this.tone(t + 0.22, 104, 0.28, 'sine', 0.2);
        break;
      case 'paint': {
        const now = performance.now();
        if (now - this.lastPaint < PAINT_MIN_INTERVAL_MS) return;
        this.lastPaint = now;
        this.tone(t, 880 + Math.random() * 300, 0.07, 'sine', 0.04);
        break;
      }
      case 'win':
        HICAZ_STEPS.forEach((step, i) =>
          this.tone(t + i * 0.09, semitone(D4_HZ, step), 0.4, 'triangle', 0.14, 1800),
        );
        this.tone(t + 0.76, semitone(D4_HZ, 12), 1, 'sine', 0.13);
        this.tone(t + 0.76, semitone(D4_HZ, 7), 1, 'sine', 0.1);
        break;
      case 'fail':
        this.tone(t, 294, 0.3, 'sine', 0.14);
        this.tone(t + 0.24, 220, 0.5, 'sine', 0.13);
        break;
      case 'button':
        this.tone(t, 660, 0.05, 'sine', 0.1);
        break;
      case 'booster':
        this.sweep(t, 300, 1400, 0.4, 0.12);
        this.tone(t + 0.3, 784, 0.3, 'sine', 0.08);
        break;
    }
  }

  private createNoise(context: AudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private envelope(start: number, duration: number, peak: number): GainNode {
    const context = this.context as AudioContext;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    // A soft onset: 18 ms is quick enough to feel instant, slow enough not to click.
    gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.018, duration / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    gain.connect(this.master as GainNode);
    return gain;
  }

  private tone(
    start: number,
    hz: number,
    duration: number,
    type: OscillatorType,
    peak: number,
    lowpassHz?: number,
  ): void {
    const context = this.context as AudioContext;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, start);
    const out = this.envelope(start, duration, peak);
    if (lowpassHz) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpassHz;
      osc.connect(filter).connect(out);
    } else {
      osc.connect(out);
    }
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** Band-passed noise burst: the "stone on stone" part of a tap. */
  private click(start: number, hz: number, duration: number, peak: number): void {
    const context = this.context as AudioContext;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = 0.9;
    source.connect(filter).connect(this.envelope(start, duration, peak));
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  private sweep(start: number, fromHz: number, toHz: number, duration: number, peak: number): void {
    const context = this.context as AudioContext;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2;
    filter.frequency.setValueAtTime(fromHz, start);
    filter.frequency.exponentialRampToValueAtTime(toHz, start + duration);
    source.connect(filter).connect(this.envelope(start, duration, peak));
    source.start(start);
    source.stop(start + duration + 0.02);
  }
}
