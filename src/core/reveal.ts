import { REVEAL_WINDOW_SIZE } from './constants';

export interface MosaicCell {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  /** Palette index, or GROUND_COLOR for pre-laid background cells. */
  readonly color: number;
}

export const GROUND_COLOR = -1;

/** The cells one triple paints. Segments of one colour are painted in rank order. */
export interface Segment {
  readonly index: number;
  readonly color: number;
  readonly rank: number;
  readonly cells: readonly number[];
}

export interface RevealPlan {
  readonly colorCount: number;
  /** Global centre-out order; orderedReveal opens them in exactly this order. */
  readonly segments: readonly Segment[];
  readonly segmentsByColor: readonly (readonly number[])[];
}

interface RankedCell {
  readonly index: number;
  readonly distance: number;
  readonly angle: number;
}

export function buildRevealPlan(
  width: number,
  height: number,
  cells: readonly MosaicCell[],
  triplesByColor: readonly number[],
): RevealPlan {
  const centerX = (width - 1) / 2;
  const centerY = (height - 1) / 2;
  const colorCount = triplesByColor.length;

  const drafts: { color: number; rank: number; cells: number[]; key: number }[] = [];
  for (let color = 0; color < colorCount; color++) {
    const ranked: RankedCell[] = cells
      .filter((cell) => cell.color === color)
      .map((cell) => ({
        index: cell.index,
        distance: Math.hypot(cell.x - centerX, cell.y - centerY),
        // Angle as tie-breaker gives each ring a sweeping, spiral-like fill.
        angle: (Math.atan2(cell.y - centerY, cell.x - centerX) + Math.PI * 2.5) % (Math.PI * 2),
      }))
      .sort((a, b) => a.distance - b.distance || a.angle - b.angle);

    const triples = triplesByColor[color] ?? 0;
    if (triples > ranked.length) {
      throw new Error(`colour ${color} has ${triples} triples but only ${ranked.length} cells`);
    }
    for (let rank = 0; rank < triples; rank++) {
      const from = Math.floor((rank * ranked.length) / triples);
      const to = Math.floor(((rank + 1) * ranked.length) / triples);
      const slice = ranked.slice(from, to);
      const key = slice.reduce((sum, cell) => sum + cell.distance, 0) / slice.length;
      drafts.push({ color, rank, cells: slice.map((cell) => cell.index), key });
    }
  }

  drafts.sort((a, b) => a.key - b.key || a.rank - b.rank || a.color - b.color);
  const segments: Segment[] = drafts.map((draft, index) => ({
    index,
    color: draft.color,
    rank: draft.rank,
    cells: draft.cells,
  }));
  const segmentsByColor: number[][] = Array.from({ length: colorCount }, () => []);
  for (const segment of segments) segmentsByColor[segment.color]?.push(segment.index);
  return { colorCount, segments, segmentsByColor };
}

export function isSegmentPainted(segment: Segment, painted: ArrayLike<number>): boolean {
  return segment.rank < (painted[segment.color] ?? 0);
}

/** First unpainted segments in global order: the colours orderedReveal currently accepts. */
export function revealWindow(
  plan: RevealPlan,
  painted: ArrayLike<number>,
  size: number = REVEAL_WINDOW_SIZE,
): number[] {
  const open: number[] = [];
  for (const segment of plan.segments) {
    if (open.length >= size) break;
    if (!isSegmentPainted(segment, painted)) open.push(segment.index);
  }
  return open;
}

export function nextSegmentOfColor(
  plan: RevealPlan,
  painted: ArrayLike<number>,
  color: number,
): number {
  return plan.segmentsByColor[color]?.[painted[color] ?? 0] ?? -1;
}

export function isColorOpen(
  plan: RevealPlan,
  painted: ArrayLike<number>,
  color: number,
  size: number = REVEAL_WINDOW_SIZE,
): boolean {
  const target = nextSegmentOfColor(plan, painted, color);
  if (target < 0) return false;
  let unpaintedBefore = 0;
  for (let i = 0; i < target; i++) {
    const segment = plan.segments[i];
    if (segment && !isSegmentPainted(segment, painted)) unpaintedBefore++;
    if (unpaintedBefore >= size) return false;
  }
  return true;
}

export function totalSegments(plan: RevealPlan): number {
  return plan.segments.length;
}
