import { artifactMosaic, type ArtifactId } from '../artifacts';
import type { TileColor } from '../colors';
import { landmarkMosaic, type LandmarkPainting } from '../landmarks';
import { BASKET_CAPACITY, TRIPLE_SIZE } from '../constants';
import { parseMosaic, type DifficultyTier, type LevelDefinition, type MosaicStyle } from '../level';
import { buildRevealPlan } from '../reveal';
import { createRng, type Rng } from '../rng';
import {
  chooseBoardShape,
  dealSequence,
  distributeHeights,
  MAX_BOARD_COLUMNS,
  MAX_BOARD_ROWS,
  MAX_STACK_DEPTH,
} from './layout';
import { NO_MARKS, placeMarks, type MarkPlan } from './marks';
import { generatePattern } from './patterns';
import { buildPlayableSequence } from './sequence';

export interface LevelPlan {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly style: MosaicStyle;
  readonly difficulty: DifficultyTier;
  readonly gridSize: number;
  /** Requested colours; a motif may use fewer. */
  readonly colors: number;
  readonly triples: number;
  readonly averageDepth: number;
  readonly decoyRate: number;
  /** For 'museum' levels: the drawing to paint, which fixes the motif and its colours. */
  readonly artifact?: ArtifactId;
  /** For 'silhouette' levels: the landmark, the time of day and which way it faces. */
  readonly landmark?: LandmarkPainting;
  /** Special tiles to place; none when left out. */
  readonly marks?: MarkPlan;
}

const MIN_STACKS = 4;

/** Colour order each style reaches for first; the first entry usually carries the frame. */
const STYLE_PALETTES: Record<MosaicStyle, readonly TileColor[]> = {
  kilim: ['coral', 'aubergine', 'saffron', 'turquoise', 'green', 'cobalt'],
  roman: ['aubergine', 'coral', 'saffron', 'green', 'turquoise', 'cobalt'],
  opus: ['saffron', 'cobalt', 'coral', 'turquoise', 'green', 'aubergine'],
  seljuk: ['turquoise', 'cobalt', 'aubergine', 'saffron', 'coral', 'green'],
  iznik: ['cobalt', 'turquoise', 'coral', 'green', 'aubergine', 'saffron'],
  zellige: ['green', 'cobalt', 'saffron', 'aubergine', 'turquoise', 'coral'],
  azulejo: ['cobalt', 'saffron', 'turquoise', 'green', 'aubergine', 'coral'],
  talavera: ['cobalt', 'saffron', 'coral', 'green', 'turquoise', 'aubergine'],
  seigaiha: ['cobalt', 'coral', 'turquoise', 'aubergine', 'saffron', 'green'],
  girih: ['turquoise', 'cobalt', 'saffron', 'green', 'coral', 'aubergine'],
  delft: ['cobalt', 'turquoise', 'saffron', 'aubergine', 'green', 'coral'],
  jaali: ['coral', 'saffron', 'green', 'turquoise', 'cobalt', 'aubergine'],
  faience: ['turquoise', 'cobalt', 'saffron', 'coral', 'green', 'aubergine'],
  carpet: ['coral', 'cobalt', 'saffron', 'aubergine', 'turquoise', 'green'],
  tocapu: ['coral', 'saffron', 'aubergine', 'green', 'cobalt', 'turquoise'],
  tessera: ['cobalt', 'saffron', 'green', 'turquoise', 'coral', 'aubergine'],
  alicatado: ['green', 'turquoise', 'aubergine', 'saffron', 'cobalt', 'coral'],
  batik: ['aubergine', 'saffron', 'coral', 'cobalt', 'green', 'turquoise'],
  silhouette: ['cobalt', 'aubergine', 'saffron', 'green', 'coral', 'turquoise'],
  museum: ['cobalt', 'turquoise', 'coral', 'green', 'aubergine', 'saffron'],
};

function choosePalette(style: MosaicStyle, count: number, rng: Rng): TileColor[] {
  const preferred = [...STYLE_PALETTES[style]];
  // One swap inside the preferred colours keeps levels of a chapter related but not identical.
  const a = rng.int(Math.min(count + 1, preferred.length));
  const b = rng.int(Math.min(count + 1, preferred.length));
  [preferred[a], preferred[b]] = [preferred[b] as TileColor, preferred[a] as TileColor];
  return preferred.slice(0, count);
}

/** Splits the triple budget across colours by their share of the mosaic. */
export function allocateTriples(cellCounts: readonly number[], target: number): number[] {
  const total = cellCounts.reduce((sum, n) => sum + n, 0);
  const allocation = cellCounts.map((n) =>
    Math.max(1, Math.min(n, Math.round((target * n) / total))),
  );
  const sum = (): number => allocation.reduce((s, n) => s + n, 0);
  while (sum() > target) {
    let largest = -1;
    allocation.forEach((n, i) => {
      if (n > 1 && (largest < 0 || n > (allocation[largest] ?? 0))) largest = i;
    });
    if (largest < 0) break;
    allocation[largest] = (allocation[largest] ?? 0) - 1;
  }
  while (sum() < target) {
    let roomiest = -1;
    let bestRatio = 0;
    allocation.forEach((n, i) => {
      const cells = cellCounts[i] ?? 0;
      if (n < cells && cells / n > bestRatio) {
        bestRatio = cells / n;
        roomiest = i;
      }
    });
    if (roomiest < 0) break;
    allocation[roomiest] = (allocation[roomiest] ?? 0) + 1;
  }
  return allocation;
}

function stackCountFor(totalTiles: number, averageDepth: number): number {
  const maxStacks = MAX_BOARD_COLUMNS * MAX_BOARD_ROWS;
  const wanted = Math.round(totalTiles / averageDepth);
  const needed = Math.ceil(totalTiles / MAX_STACK_DEPTH);
  return Math.min(maxStacks, Math.max(MIN_STACKS, needed, wanted));
}

/**
 * Builds one candidate: motif, colour split, a winning tap order, and a board dealt from
 * that order. Analysis is left empty; the caller decides whether the candidate is kept.
 */
export function generateCandidate(plan: LevelPlan, seed: number): LevelDefinition {
  const rng = createRng(seed);
  const drawing = plan.artifact
    ? artifactMosaic(plan.artifact)
    : plan.landmark
      ? landmarkMosaic(plan.landmark, plan.colors)
      : null;
  const pattern = drawing
    ? { rows: drawing.rows, colorCount: drawing.palette.length }
    : generatePattern(plan.style, plan.gridSize, plan.colors, rng);
  const palette = drawing ? drawing.palette : choosePalette(plan.style, pattern.colorCount, rng);
  const cells = parseMosaic(pattern.rows, palette.length);
  const cellCounts = palette.map((_, color) => cells.filter((c) => c.color === color).length);
  const triplesByColor = allocateTriples(cellCounts, plan.triples);
  const reveal = buildRevealPlan(plan.gridSize, plan.gridSize, cells, triplesByColor);

  const sequence = buildPlayableSequence(
    reveal,
    {
      basketCounts: palette.map(() => 0),
      painted: palette.map(() => 0),
      remaining: triplesByColor.map((t) => t * TRIPLE_SIZE),
      capacity: BASKET_CAPACITY,
    },
    { decoyRate: plan.decoyRate },
    rng,
  );
  if (!sequence) throw new Error(`no playable order for ${plan.id} (seed ${seed})`);

  const stackCount = stackCountFor(sequence.length, plan.averageDepth);
  const shape = chooseBoardShape(stackCount, rng);
  const heights = distributeHeights(sequence.length, stackCount, rng);
  const placement: number[] = [];
  const dealt = dealSequence(sequence, heights, rng, placement);
  const marks = placeMarks(reveal, sequence, placement, plan.marks ?? NO_MARKS, rng);

  return {
    id: plan.id,
    number: plan.number,
    title: plan.title,
    style: plan.style,
    difficulty: plan.difficulty,
    ...(plan.artifact ? { artifact: plan.artifact } : {}),
    ...(plan.landmark ? { landmark: plan.landmark.landmark } : {}),
    palette,
    mosaic: pattern.rows,
    board: {
      columns: shape.columns,
      rows: shape.rows,
      stacks: shape.slots.map((slot, i) => ({
        column: slot.column,
        row: slot.row,
        topToBottom: (dealt[i] ?? []).map((color) => palette[color] as TileColor),
      })),
    },
    ...(marks.length > 0 ? { marks } : {}),
    analysis: {
      moves: sequence.length,
      peakBasket: 0,
      heuristicWinRate: { classic: 0, orderedReveal: 0 },
      carefulWinRate: 0,
      estimatedSeconds: 0,
      verifiedModes: [],
    },
  };
}
