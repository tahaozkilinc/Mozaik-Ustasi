export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface LayoutInput {
  readonly width: number;
  readonly height: number;
  readonly boardColumns: number;
  readonly boardRows: number;
  readonly capacity: number;
  readonly showNext: boolean;
}

export interface GameLayout {
  readonly mosaic: { readonly x: number; readonly y: number; readonly size: number };
  readonly next: Rect | null;
  readonly board: Rect;
  readonly tile: number;
  readonly peek: number;
  readonly stackCenter: (column: number, row: number) => Point;
  readonly basket: Rect;
  readonly slot: number;
  readonly slotCenters: readonly Point[];
  /** The combo hourglass, left of the slots inside the basket. */
  readonly hourglass: Rect;
}

export const VISIBLE_LOWER_LAYERS = 3;

const PAD = 12;
const GAP = 10;
const NEXT_HEIGHT = 30;
const MAX_TILE = 64;
const MIN_TILE = 32;
const MIN_MOSAIC = 180;
const MAX_SLOT = 58;
const SLOT_GAP = 6;
const BASKET_PAD = 10;
const BOARD_PAD = 10;
const ROW_GAP = 8;
const COLUMN_GAP_RATIO = 0.22;
const PEEK_RATIO = 0.11;
const EDGE_RATIO = 0.1;
const MOSAIC_SHARE = 0.52;
/** Hourglass width as a share of a slot, and the gap between it and the first slot. */
const HOURGLASS_RATIO = 0.62;
const HOURGLASS_GAP = 8;

/** Vertical room one stack needs: the tile, its fired edge, and the peeking lower layers. */
const stackFootprint = (tile: number): number =>
  tile * (1 + EDGE_RATIO + PEEK_RATIO * VISIBLE_LOWER_LAYERS);

export function computeGameLayout(input: LayoutInput): GameLayout {
  const { width, height, boardColumns, boardRows, capacity } = input;
  const innerWidth = width - PAD * 2;

  const slot = Math.min(
    MAX_SLOT,
    (innerWidth - BASKET_PAD * 2 - (capacity - 1) * SLOT_GAP - HOURGLASS_GAP) /
      (capacity + HOURGLASS_RATIO),
  );
  const basketHeight = slot + BASKET_PAD * 2;
  const nextHeight = input.showNext ? NEXT_HEIGHT : 0;
  const available = height - PAD * 2 - basketHeight - nextHeight - GAP * 2;

  const boardChrome = BOARD_PAD * 2 + (boardRows - 1) * ROW_GAP;
  const tileByWidth = Math.min(
    MAX_TILE,
    (innerWidth - BOARD_PAD * 2) / (boardColumns + (boardColumns - 1) * COLUMN_GAP_RATIO),
  );
  const boardNeed = (tile: number): number => boardRows * stackFootprint(tile) + boardChrome;

  let mosaicSize = Math.min(innerWidth, available * MOSAIC_SHARE);
  let tile = Math.min(
    tileByWidth,
    (available - mosaicSize - boardChrome) / (boardRows * stackFootprint(1)),
  );
  if (tile < MIN_TILE) {
    tile = Math.min(tileByWidth, MIN_TILE);
    mosaicSize = Math.max(MIN_MOSAIC, available - boardNeed(tile));
    tile = Math.min(tile, (available - mosaicSize - boardChrome) / (boardRows * stackFootprint(1)));
  }
  // Whatever the board does not need goes back to the mosaic.
  mosaicSize = Math.min(innerWidth, Math.max(mosaicSize, available - boardNeed(tile)));

  let y = PAD;
  const mosaic = { x: (width - mosaicSize) / 2, y, size: mosaicSize };
  y += mosaicSize + GAP;
  const next = input.showNext ? { x: PAD, y, w: innerWidth, h: NEXT_HEIGHT } : null;
  y += nextHeight;

  const basket = { x: PAD, y: height - PAD - basketHeight, w: innerWidth, h: basketHeight };

  const columnGap = tile * COLUMN_GAP_RATIO;
  const pitch = stackFootprint(tile) + ROW_GAP;
  const contentWidth = boardColumns * tile + (boardColumns - 1) * columnGap;
  const contentHeight = boardRows * pitch - ROW_GAP;
  // The table hugs its stacks; spare height becomes breathing room around it.
  const region = basket.y - GAP - y;
  const boardHeight = Math.min(region, contentHeight + BOARD_PAD * 2);
  const board = { x: PAD, y: y + (region - boardHeight) / 2, w: innerWidth, h: boardHeight };
  const left = board.x + (board.w - contentWidth) / 2;
  const top = board.y + (board.h - contentHeight) / 2;
  const stackCenter = (column: number, row: number): Point => ({
    x: left + column * (tile + columnGap) + tile / 2,
    y: top + row * pitch + tile / 2,
  });

  const slotsWidth = capacity * slot + (capacity - 1) * SLOT_GAP;
  const hourglassWidth = slot * HOURGLASS_RATIO;
  const groupLeft = basket.x + (basket.w - slotsWidth - hourglassWidth - HOURGLASS_GAP) / 2;
  const hourglass = {
    x: groupLeft,
    y: basket.y + BASKET_PAD,
    w: hourglassWidth,
    h: slot,
  };
  const slotLeft = groupLeft + hourglassWidth + HOURGLASS_GAP;
  const slotCenters = Array.from({ length: capacity }, (_, i) => ({
    x: slotLeft + i * (slot + SLOT_GAP) + slot / 2,
    y: basket.y + basket.h / 2,
  }));

  return {
    mosaic,
    next,
    board,
    tile,
    peek: tile * PEEK_RATIO,
    stackCenter,
    basket,
    slot,
    slotCenters,
    hourglass,
  };
}
