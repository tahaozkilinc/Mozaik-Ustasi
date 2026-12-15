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
export class CompactGame {
  readonly heights: Int8Array;
  readonly counts: Int8Array;
  readonly painted: Int8Array;
  occupancy = 0;
  paintedTotal = 0;
  remainingTiles: number;
  readonly totalSegments: number;

  constructor(
    readonly level: PreparedLevel,
    readonly mode: RevealMode,
    readonly capacity: number = BASKET_CAPACITY,
  ) {
    this.heights = Int8Array.from(level.initialStacks.map((stack) => stack.length));
    this.counts = new Int8Array(level.colorCount);
    this.painted = new Int8Array(level.colorCount);
    this.remainingTiles = level.initialStacks.reduce((sum, stack) => sum + stack.length, 0);
    this.totalSegments = level.segments.length;
  }

  get won(): boolean {
    return this.paintedTotal === this.totalSegments;
  }

  get lost(): boolean {
    if (this.won) return false;
    return isBasketOverflowing(this.occupancy, this.capacity) || this.remainingTiles === 0;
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
