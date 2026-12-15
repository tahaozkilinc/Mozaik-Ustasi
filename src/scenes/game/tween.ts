export type Easing = (t: number) => number;

const BACK_OVERSHOOT = 1.70158;

export const ease = {
  linear: (t: number): number => t,
  outQuad: (t: number): number => 1 - (1 - t) * (1 - t),
  inQuad: (t: number): number => t * t,
  outCubic: (t: number): number => 1 - (1 - t) ** 3,
  inOutCubic: (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t: number): number => {
    const c3 = BACK_OVERSHOOT + 1;
    return 1 + c3 * (t - 1) ** 3 + BACK_OVERSHOOT * (t - 1) ** 2;
  },
} satisfies Record<string, Easing>;

interface Track {
  readonly start: number;
  readonly duration: number;
  readonly easing: Easing;
  readonly update: (t: number) => void;
  readonly resolve: () => void;
}

/** Time-based tracks driven by the render loop; `run` resolves when a track ends. */
export class Animator {
  private tracks: Track[] = [];
  private clock = 0;

  get busy(): boolean {
    return this.tracks.length > 0;
  }

  run(
    duration: number,
    update: (t: number) => void,
    options: { delay?: number; easing?: Easing } = {},
  ): Promise<void> {
    return new Promise((resolve) => {
      this.tracks.push({
        start: this.clock + (options.delay ?? 0),
        duration: Math.max(1, duration),
        easing: options.easing ?? ease.outCubic,
        update,
        resolve,
      });
    });
  }

  wait(ms: number): Promise<void> {
    return this.run(ms, () => undefined, { easing: ease.linear });
  }

  step(now: number): void {
    this.clock = now;
    const finished: Track[] = [];
    for (const track of this.tracks) {
      if (now < track.start) continue;
      const raw = Math.min(1, (now - track.start) / track.duration);
      track.update(track.easing(raw));
      if (raw >= 1) finished.push(track);
    }
    if (finished.length === 0) return;
    this.tracks = this.tracks.filter((track) => !finished.includes(track));
    for (const track of finished) track.resolve();
  }

  setClock(now: number): void {
    this.clock = now;
  }

  clear(): void {
    this.tracks = [];
  }
}

export function quadraticPoint(
  from: { x: number; y: number },
  control: { x: number; y: number },
  to: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
    y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
  };
}
