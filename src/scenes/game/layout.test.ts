import { describe, expect, it } from 'vitest';
import { GAME_BOOSTER_BAR_HEIGHT, GAME_TOP_BAR_HEIGHT } from '../../ui/theme';
import { computeGameLayout, VISIBLE_LOWER_LAYERS } from './layout';

const VIEWPORTS = [
  { width: 360, height: 800, insets: 0 },
  { width: 390, height: 844, insets: 81 },
  { width: 430, height: 932, insets: 81 },
  { width: 412, height: 915, insets: 24 },
];

const BOARDS = [
  { boardColumns: 3, boardRows: 2 },
  { boardColumns: 5, boardRows: 3 },
];

describe('game layout', () => {
  for (const viewport of VIEWPORTS) {
    for (const board of BOARDS) {
      for (const capacity of [5, 7]) {
        it(`fits ${viewport.width}x${viewport.height} with ${board.boardColumns}x${board.boardRows} stacks and ${capacity} slots`, () => {
          const width = viewport.width;
          const height =
            viewport.height - viewport.insets - GAME_TOP_BAR_HEIGHT - GAME_BOOSTER_BAR_HEIGHT;
          const layout = computeGameLayout({ width, height, ...board, capacity, showNext: true });

          expect(layout.tile).toBeGreaterThanOrEqual(30);
          expect(layout.mosaic.size).toBeGreaterThanOrEqual(180);
          expect(layout.mosaic.x).toBeGreaterThanOrEqual(0);
          expect(layout.mosaic.x + layout.mosaic.size).toBeLessThanOrEqual(width);
          expect(layout.mosaic.y + layout.mosaic.size).toBeLessThanOrEqual(layout.board.y);
          expect(layout.board.y + layout.board.h).toBeLessThanOrEqual(layout.basket.y);
          expect(layout.basket.y + layout.basket.h).toBeLessThanOrEqual(height);

          const lowest =
            layout.stackCenter(0, board.boardRows - 1).y +
            layout.tile / 2 +
            layout.peek * VISIBLE_LOWER_LAYERS;
          expect(lowest).toBeLessThanOrEqual(layout.board.y + layout.board.h);
          const rightmost = layout.stackCenter(board.boardColumns - 1, 0).x + layout.tile / 2;
          expect(rightmost).toBeLessThanOrEqual(layout.board.x + layout.board.w);

          const firstSlot = layout.slotCenters[0]!;
          expect(layout.hourglass.x).toBeGreaterThanOrEqual(layout.basket.x);
          expect(layout.hourglass.x + layout.hourglass.w).toBeLessThan(
            firstSlot.x - layout.slot / 2,
          );
          const lastSlot = layout.slotCenters[capacity - 1]!;
          expect(lastSlot.x + layout.slot / 2).toBeLessThanOrEqual(
            layout.basket.x + layout.basket.w,
          );
        });
      }
    }
  }
});
