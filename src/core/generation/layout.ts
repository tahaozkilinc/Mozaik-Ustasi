import type { Rng } from '../rng';

export const MAX_BOARD_COLUMNS = 5;
export const MAX_BOARD_ROWS = 3;
export const MAX_STACK_DEPTH = 7;

export interface BoardSlot {
  readonly column: number;
  readonly row: number;
}

export interface BoardShape {
  readonly columns: number;
  readonly rows: number;
  readonly slots: readonly BoardSlot[];
}

function rowSizes(stackCount: number, rng: Rng): number[] {
  const rows = Math.min(MAX_BOARD_ROWS, Math.max(1, Math.ceil(stackCount / MAX_BOARD_COLUMNS)));
  const base = Math.floor(stackCount / rows);
  const sizes = Array.from({ length: rows }, () => base);
  let extra = stackCount - base * rows;
  // Extra stacks go to the outer rows or the middle row, which gives a few distinct silhouettes.
  const order = rng.chance(0.5)
    ? [...sizes.keys()]
    : [...sizes.keys()].sort((a, b) => Math.abs(a - (rows - 1) / 2) - Math.abs(b - (rows - 1) / 2));
  for (const row of order) {
    if (extra === 0) break;
    if ((sizes[row] ?? 0) < MAX_BOARD_COLUMNS) {
      sizes[row] = (sizes[row] ?? 0) + 1;
      extra--;
    }
  }
  return sizes;
}

/** Rows are centred, so shorter rows sit on half columns like hand-laid tiles. */
export function chooseBoardShape(stackCount: number, rng: Rng): BoardShape {
  if (stackCount > MAX_BOARD_COLUMNS * MAX_BOARD_ROWS) {
    throw new Error(`board cannot hold ${stackCount} stacks`);
  }
  const sizes = rowSizes(stackCount, rng);
  const columns = Math.max(...sizes);
  const slots: BoardSlot[] = [];
  sizes.forEach((size, row) => {
    const offset = (columns - size) / 2;
    for (let i = 0; i < size; i++) slots.push({ column: offset + i, row });
  });
  return { columns, rows: sizes.length, slots };
}

export function distributeHeights(total: number, stackCount: number, rng: Rng): number[] {
  if (total < stackCount) throw new Error('fewer tiles than stacks');
  if (total > stackCount * MAX_STACK_DEPTH) throw new Error('tiles do not fit the board');
  const heights = Array.from({ length: stackCount }, () => 1);
  let left = total - stackCount;
  while (left > 0) {
    const stack = rng.int(stackCount);
    if ((heights[stack] ?? 0) >= MAX_STACK_DEPTH) continue;
    heights[stack] = (heights[stack] ?? 0) + 1;
    left--;
  }
  return heights;
}

/**
 * Deals a winning tap order onto stacks of fixed heights. Each stack receives a
 * subsequence top-first, so whatever the split, the order stays playable. When given,
 * `placement` receives the stack each tap of the order was dealt to.
 */
export function dealSequence(
  sequence: readonly number[],
  heights: readonly number[],
  rng: Rng,
  placement?: number[],
): number[][] {
  const room = [...heights];
  const topToBottom: number[][] = heights.map(() => []);
  for (const color of sequence) {
    const total = room.reduce((sum, r) => sum + r * r, 0);
    let roll = rng.next() * total;
    let chosen = room.findIndex((r) => r > 0);
    for (let stack = 0; stack < room.length; stack++) {
      const r = room[stack] ?? 0;
      if (r === 0) continue;
      roll -= r * r;
      if (roll <= 0) {
        chosen = stack;
        break;
      }
    }
    topToBottom[chosen]?.push(color);
    placement?.push(chosen);
    room[chosen] = (room[chosen] ?? 0) - 1;
  }
  return topToBottom;
}
