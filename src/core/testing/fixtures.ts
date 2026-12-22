import type { TileColor } from '../colors';
import type { BoardDefinition, LevelDefinition } from '../level';

export function makeLevel(overrides: {
  palette: TileColor[];
  mosaic: string[];
  board: BoardDefinition;
  id?: string;
}): LevelDefinition {
  return {
    id: overrides.id ?? 'fixture',
    number: 1,
    title: 'Fixture',
    style: 'kilim',
    difficulty: 'normal',
    palette: overrides.palette,
    mosaic: overrides.mosaic,
    board: overrides.board,
    analysis: {
      moves: 0,
      peakBasket: 0,
      heuristicWinRate: { classic: 0, orderedReveal: 0 },
      carefulWinRate: 0,
      estimatedSeconds: 0,
      verifiedModes: [],
    },
  };
}

/** Twelve tiles, three colours: cobalt x6, coral x3, turquoise x3. */
export const smallLevel = makeLevel({
  palette: ['cobalt', 'coral', 'turquoise'],
  mosaic: ['11211', '13331', '12321', '13331', '11211'],
  board: {
    columns: 3,
    rows: 2,
    stacks: [
      { column: 0, row: 0, topToBottom: ['cobalt', 'coral'] },
      { column: 1, row: 0, topToBottom: ['cobalt', 'turquoise', 'cobalt'] },
      { column: 2, row: 0, topToBottom: ['coral', 'cobalt'] },
      { column: 0, row: 1, topToBottom: ['turquoise', 'cobalt', 'coral'] },
      { column: 1, row: 1, topToBottom: ['turquoise', 'cobalt'] },
    ],
  },
});

/** A single column whose forced order fills the basket with five singles. */
export const doomedLevel = makeLevel({
  id: 'doomed',
  palette: ['cobalt', 'coral', 'turquoise'],
  mosaic: ['123', '123', '123'],
  board: {
    columns: 1,
    rows: 1,
    stacks: [
      {
        column: 0,
        row: 0,
        topToBottom: [
          'cobalt',
          'coral',
          'turquoise',
          'cobalt',
          'coral',
          'turquoise',
          'cobalt',
          'coral',
          'turquoise',
        ],
      },
    ],
  },
});
