import { ARTIFACT_IDS, type ArtifactId } from './artifacts';
import { isTileColor, type TileColor } from './colors';
import { TRIPLE_SIZE } from './constants';
import { buildRevealPlan, GROUND_COLOR, type MosaicCell, type RevealPlan } from './reveal';

export type RevealMode = 'classic' | 'orderedReveal';
export const REVEAL_MODES: readonly RevealMode[] = ['classic', 'orderedReveal'];

export const MOSAIC_STYLES = [
  'kilim',
  'roman',
  'opus',
  'seljuk',
  'iznik',
  'zellige',
  'azulejo',
  'talavera',
  'seigaiha',
  'girih',
  'delft',
  'jaali',
  'faience',
  'carpet',
  'tocapu',
  /** A museum piece drawn as a pixel mosaic; the level names it in `artifact`. */
  'museum',
] as const;
export type MosaicStyle = (typeof MOSAIC_STYLES)[number];

export type DifficultyTier = 'easy' | 'normal' | 'hard';

export const GROUND_CELL = '.';

export interface StackDefinition {
  readonly column: number;
  readonly row: number;
  readonly topToBottom: readonly TileColor[];
}

export interface BoardDefinition {
  readonly columns: number;
  readonly rows: number;
  readonly stacks: readonly StackDefinition[];
}

export interface LevelAnalysis {
  /** Taps in the solver's solution. */
  readonly moves: number;
  /** Lowest basket fill (at the moment a tile lands) the solver could keep to. */
  readonly peakBasket: number;
  readonly heuristicWinRate: { readonly classic: number; readonly orderedReveal: number };
  /** First-try win rate of the attentive player model (classic mode, no boosters). */
  readonly carefulWinRate: number;
  readonly estimatedSeconds: number;
  readonly verifiedModes: readonly RevealMode[];
}

export interface LevelDefinition {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly style: MosaicStyle;
  readonly difficulty: DifficultyTier;
  /** The museum piece a 'museum' level draws. */
  readonly artifact?: ArtifactId;
  /** Digit n in the mosaic rows refers to palette[n - 1]. */
  readonly palette: readonly TileColor[];
  readonly mosaic: readonly string[];
  readonly board: BoardDefinition;
  readonly analysis: LevelAnalysis;
}

/** From Samarkand (the tenth city) on, only the top tile of each stack shows. */
export const VEILED_FROM_LEVEL = 217;

export function isVeiled(definition: LevelDefinition): boolean {
  return definition.number >= VEILED_FROM_LEVEL;
}

export interface PreparedLevel extends RevealPlan {
  readonly definition: LevelDefinition;
  readonly width: number;
  readonly height: number;
  readonly cells: readonly MosaicCell[];
  /** Palette indexes, bottom to top, so the playable tile is the last element. */
  readonly initialStacks: readonly (readonly number[])[];
  readonly tilesByColor: readonly number[];
}

export function parseMosaic(rows: readonly string[], paletteSize: number): MosaicCell[] {
  const cells: MosaicCell[] = [];
  rows.forEach((row, y) => {
    [...row].forEach((char, x) => {
      const color = char === GROUND_CELL ? GROUND_COLOR : Number.parseInt(char, 10) - 1;
      if (color !== GROUND_COLOR && !(color >= 0 && color < paletteSize)) {
        throw new Error(`invalid mosaic cell '${char}' at ${x},${y}`);
      }
      cells.push({ index: cells.length, x, y, color });
    });
  });
  return cells;
}

export function countTilesByColor(definition: LevelDefinition): number[] {
  const counts = definition.palette.map(() => 0);
  for (const stack of definition.board.stacks) {
    for (const color of stack.topToBottom) {
      const index = definition.palette.indexOf(color);
      if (index >= 0) counts[index] = (counts[index] ?? 0) + 1;
    }
  }
  return counts;
}

export function validateLevel(definition: LevelDefinition): string[] {
  const errors: string[] = [];
  const { palette, mosaic, board } = definition;

  if (palette.length === 0) errors.push('palette is empty');
  if (new Set(palette).size !== palette.length) errors.push('palette has duplicates');
  palette.forEach((color) => {
    if (!isTileColor(color)) errors.push(`unknown colour '${String(color)}'`);
  });

  if ((definition.style === 'museum') !== (definition.artifact !== undefined)) {
    errors.push('museum levels, and only they, name an artifact');
  }
  if (definition.artifact !== undefined && !ARTIFACT_IDS.includes(definition.artifact)) {
    errors.push(`unknown artifact '${String(definition.artifact)}'`);
  }

  const width = mosaic[0]?.length ?? 0;
  if (width === 0) errors.push('mosaic is empty');
  if (mosaic.some((row) => row.length !== width)) errors.push('mosaic rows differ in length');

  let cells: MosaicCell[] = [];
  try {
    cells = parseMosaic(mosaic, palette.length);
  } catch (error) {
    errors.push((error as Error).message);
  }

  const tiles = countTilesByColor(definition);
  board.stacks.forEach((stack, index) => {
    if (stack.topToBottom.length === 0) errors.push(`stack ${index} is empty`);
    stack.topToBottom.forEach((color) => {
      if (!palette.includes(color)) errors.push(`stack ${index} uses '${color}' outside palette`);
    });
    if (stack.column < 0 || stack.column > board.columns - 1) {
      errors.push(`stack ${index} column out of range`);
    }
    if (stack.row < 0 || stack.row > board.rows - 1) errors.push(`stack ${index} row out of range`);
  });
  const positions = new Set(board.stacks.map((stack) => `${stack.column}:${stack.row}`));
  if (positions.size !== board.stacks.length) errors.push('two stacks share a position');

  palette.forEach((color, index) => {
    const tileCount = tiles[index] ?? 0;
    const cellCount = cells.filter((cell) => cell.color === index).length;
    if (tileCount === 0) errors.push(`no tiles for '${color}'`);
    if (tileCount % TRIPLE_SIZE !== 0) {
      errors.push(`'${color}' has ${tileCount} tiles, not a multiple of ${TRIPLE_SIZE}`);
    }
    if (cellCount < tileCount / TRIPLE_SIZE) {
      errors.push(`'${color}' has fewer cells (${cellCount}) than triples`);
    }
  });
  return errors;
}

export function prepareLevel(definition: LevelDefinition): PreparedLevel {
  const errors = validateLevel(definition);
  if (errors.length > 0) {
    throw new Error(`level ${definition.id} is invalid: ${errors.join('; ')}`);
  }
  const width = definition.mosaic[0]?.length ?? 0;
  const height = definition.mosaic.length;
  const cells = parseMosaic(definition.mosaic, definition.palette.length);
  const tilesByColor = countTilesByColor(definition);
  const plan = buildRevealPlan(
    width,
    height,
    cells,
    tilesByColor.map((count) => count / TRIPLE_SIZE),
  );
  const initialStacks = definition.board.stacks.map((stack) =>
    [...stack.topToBottom].reverse().map((color) => definition.palette.indexOf(color)),
  );
  return { ...plan, definition, width, height, cells, initialStacks, tilesByColor };
}
