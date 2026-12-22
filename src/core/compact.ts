import { BASKET_CAPACITY } from './constants';
import type { PreparedLevel, RevealMode } from './level';
import { isColorOpen } from './reveal';
import { isBasketOverflowing, resolveTriplesInPlace, type Resolution } from './rules';

export interface CompactMove {
  readonly stack: number;
  readonly color: number;
  /** Basket fill at the moment the tile lands, before triples resolve. */
  readonly landing: number;
  readonly resolutions: readonly Resolution[];
}

/**
 * Allocation-light mirror of the game rules for the solver and difficulty playouts.
 * It shares resolveTriplesInPlace with the real game; a test replays both side by side.
 */
/** A cracked tile: where it sits (bottom-up index in its stack) and its last tap. */
interface Crack {
  readonly stack: number;
  readonly index: number;
  readonly deadline: number;
}

export class CompactGame {
  readonly heights: Int8Array;
  readonly counts: Int8Array;
  readonly painted: Int8Array;
  occupancy = 0;
  paintedTotal = 0;
  remainingTiles: number;
  readonly totalSegments: number;
  readonly initialTiles: number;
  /** Seal of each tile, laid out like level.initialStacks (0 = none); null without seals. */
  private readonly seals: (readonly number[])[] | null;
  private readonly cracks: readonly Crack[];

  constructor(
    readonly level: PreparedLevel,
    readonly mode: RevealMode,
    readonly capacity: number = BASKET_CAPACITY,
  ) {
    this.heights = Int8Array.from(level.initialStacks.map((stack) => stack.length));
    this.counts = new Int8Array(level.colorCount);
    this.painted = new Int8Array(level.colorCount);
    this.remainingTiles = level.initialStacks.reduce((sum, stack) => sum + stack.length, 0);
    this.initialTiles = this.remainingTiles;
    this.totalSegments = level.segments.length;
    const marks = level.initialMarks;
    const sealed = marks.some((stack) => stack.some((m) => m?.seal !== undefined));
    this.seals = sealed ? marks.map((stack) => stack.map((m) => m?.seal ?? 0)) : null;
    this.cracks = marks.flatMap((stack, s) =>
      stack.flatMap((m, index) =>
        m?.crack === undefined ? [] : [{ stack: s, index, deadline: m.crack }],
      ),
    );
  }

  /** Taps made so far: every tap takes exactly one tile off the board. */
  get ticks(): number {
    return this.initialTiles - this.remainingTiles;
  }

  get won(): boolean {
    return this.paintedTotal === this.totalSegments;
  }

  get lost(): boolean {
    if (this.won) return false;
    if (isBasketOverflowing(this.occupancy, this.capacity) || this.remainingTiles === 0) {
      return true;
    }
    if (this.cracks.length > 0) {
      const ticks = this.ticks;
      for (const crack of this.cracks) {
        if ((this.heights[crack.stack] ?? 0) > crack.index && crack.deadline <= ticks) return true;
      }
    }
    return this.seals !== null && !this.anyTakeable();
  }

  /**
   * Lost already, or lost for sure: a cracked tile has fewer taps left than tiles to dig
   * through. The solver prunes on this; the real game only ends when the tile breaks.
   */
  get doomed(): boolean {
    if (this.lost) return true;
    const ticks = this.ticks;
    for (const crack of this.cracks) {
      const height = this.heights[crack.stack] ?? 0;
      if (height > crack.index && crack.deadline - ticks < height - crack.index) return true;
    }
    return false;
  }

  /** Taps left before the most urgent cracked tile in this stack must be taken, minus digging. */
  slack(stack: number): number {
    let least = Infinity;
    const height = this.heights[stack] ?? 0;
    for (const crack of this.cracks) {
      if (crack.stack !== stack || height <= crack.index) continue;
      least = Math.min(least, crack.deadline - this.ticks - (height - crack.index));
    }
    return least;
  }

  get hasCracks(): boolean {
    return this.cracks.length > 0;
  }

  /** The top tile exists and its seal (if any) is already broken. */
  canTake(stack: number): boolean {
    const height = this.heights[stack] ?? 0;
    if (height === 0) return false;
    return this.seals === null || (this.seals[stack]?.[height - 1] ?? 0) <= this.paintedTotal;
  }

  private anyTakeable(): boolean {
    for (let stack = 0; stack < this.heights.length; stack++) if (this.canTake(stack)) return true;
    return false;
  }

  topColor(stack: number): number {
    const height = this.heights[stack] ?? 0;
    if (height === 0) return -1;
    return this.level.initialStacks[stack]?.[height - 1] ?? -1;
  }

  isOpen(color: number): boolean {
    if (this.mode === 'classic') return true;
    return isColorOpen(this.level, this.painted, color);
  }

  tap(stack: number): CompactMove {
    const color = this.topColor(stack);
    this.heights[stack] = (this.heights[stack] ?? 0) - 1;
    this.remainingTiles--;
    this.counts[color] = (this.counts[color] ?? 0) + 1;
    this.occupancy++;
    const landing = this.occupancy;
    const resolutions = resolveTriplesInPlace(
      this.level,
      this.mode,
      this.counts,
      this.painted,
      color,
    );
    this.occupancy -= resolutions.length * 3;
    this.paintedTotal += resolutions.length;
    return { stack, color, landing, resolutions };
  }

  undo(move: CompactMove): void {
    for (let i = move.resolutions.length - 1; i >= 0; i--) {
      const { color } = move.resolutions[i] as Resolution;
      this.counts[color] = (this.counts[color] ?? 0) + 3;
      this.painted[color] = (this.painted[color] ?? 0) - 1;
    }
    this.occupancy += move.resolutions.length * 3;
    this.paintedTotal -= move.resolutions.length;
    this.counts[move.color] = (this.counts[move.color] ?? 0) - 1;
    this.occupancy--;
    this.remainingTiles++;
    this.heights[move.stack] = (this.heights[move.stack] ?? 0) + 1;
  }

  /** Painted counts follow from heights and basket, so they are left out of the key. */
  key(): string {
    return `${this.heights.join(',')}|${this.counts.join(',')}`;
  }
}
