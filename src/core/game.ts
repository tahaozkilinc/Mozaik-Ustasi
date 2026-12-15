import { BASKET_CAPACITY, TRIPLE_SIZE } from './constants';
import type { PreparedLevel, RevealMode } from './level';
import { revealWindow } from './reveal';
import { isBasketOverflowing, resolveTriplesInPlace } from './rules';

export interface TileRef {
  readonly id: number;
  readonly color: number;
}

export interface BasketEntry {
  readonly tile: TileRef;
  /** Stack the tile came from; undo puts it back there. */
  readonly origin: number;
}

export type GameStatus = 'playing' | 'won' | 'lost';

export interface GameState {
  readonly level: PreparedLevel;
  readonly mode: RevealMode;
  /** Bottom to top: the playable tile of a stack is its last element. */
  readonly stacks: readonly (readonly TileRef[])[];
  readonly basket: readonly BasketEntry[];
  readonly capacity: number;
  readonly paintedPerColor: readonly number[];
  readonly status: GameStatus;
  readonly moves: number;
  /** Tile ids in the order they entered the basket. */
  readonly placementLog: readonly number[];
}

export type GameEvent =
  | { type: 'tilePicked'; tile: TileRef; fromStack: number; basketIndex: number }
  | { type: 'tripleResolved'; color: number; tiles: TileRef[]; segment: number }
  | { type: 'tripleWaiting'; color: number; tiles: TileRef[] }
  | { type: 'tileReturned'; tile: TileRef; toStack: number }
  | { type: 'boardShuffled' }
  | { type: 'capacityChanged'; capacity: number }
  | {
      type: 'colorCleared';
      color: number;
      fromBoard: { tile: TileRef; stack: number }[];
      fromBasket: TileRef[];
      segments: number[];
    }
  | { type: 'won' }
  | { type: 'lost' };

export interface Transition {
  readonly state: GameState;
  readonly events: GameEvent[];
}

export function createGame(
  level: PreparedLevel,
  mode: RevealMode,
  capacity: number = BASKET_CAPACITY,
): GameState {
  let nextId = 0;
  const stacks = level.initialStacks.map((stack) =>
    stack.map((color) => ({ id: nextId++, color })),
  );
  return {
    level,
    mode,
    stacks,
    basket: [],
    capacity,
    paintedPerColor: Array.from({ length: level.colorCount }, () => 0),
    status: 'playing',
    moves: 0,
    placementLog: [],
  };
}

export function topTile(state: GameState, stackIndex: number): TileRef | undefined {
  const stack = state.stacks[stackIndex];
  return stack?.[stack.length - 1];
}

export function basketCounts(basket: readonly BasketEntry[], colorCount: number): number[] {
  const counts = Array.from({ length: colorCount }, () => 0);
  for (const entry of basket) counts[entry.tile.color] = (counts[entry.tile.color] ?? 0) + 1;
  return counts;
}

export function boardTileCount(state: GameState): number {
  return state.stacks.reduce((sum, stack) => sum + stack.length, 0);
}

/** Same-coloured tiles sit together so a forming triple is easy to read. */
export function basketInsertIndex(basket: readonly BasketEntry[], color: number): number {
  for (let i = basket.length - 1; i >= 0; i--) {
    if (basket[i]?.tile.color === color) return i + 1;
  }
  return basket.length;
}

/** Segments orderedReveal accepts right now; in classic mode every colour is open. */
export function openSegments(state: GameState): number[] {
  return state.mode === 'orderedReveal' ? revealWindow(state.level, state.paintedPerColor) : [];
}

export function waitingColors(state: GameState): number[] {
  const counts = basketCounts(state.basket, state.level.colorCount);
  return counts.flatMap((count, color) => (count >= TRIPLE_SIZE ? [color] : []));
}

export function isMosaicComplete(level: PreparedLevel, painted: readonly number[]): boolean {
  return painted.every((count, color) => count >= (level.segmentsByColor[color]?.length ?? 0));
}

function takeFirstOfColor(
  basket: readonly BasketEntry[],
  color: number,
  amount: number,
): { taken: BasketEntry[]; rest: BasketEntry[] } {
  const taken: BasketEntry[] = [];
  const rest: BasketEntry[] = [];
  for (const entry of basket) {
    if (entry.tile.color === color && taken.length < amount) taken.push(entry);
    else rest.push(entry);
  }
  return { taken, rest };
}

/**
 * Resolves triples, then decides win or loss. Every state change in the game and in
 * the boosters goes through here so the rules live in one place.
 */
export function settle(draft: GameState, events: GameEvent[], preferredColor = -1): GameState {
  const { level, mode } = draft;
  const waitingBefore = new Set(waitingColors(draft));
  const counts = basketCounts(draft.basket, level.colorCount);
  const painted = [...draft.paintedPerColor];
  const resolutions = resolveTriplesInPlace(level, mode, counts, painted, preferredColor);

  let basket: readonly BasketEntry[] = draft.basket;
  for (const { color, segment } of resolutions) {
    const { taken, rest } = takeFirstOfColor(basket, color, TRIPLE_SIZE);
    basket = rest;
    events.push({ type: 'tripleResolved', color, tiles: taken.map((e) => e.tile), segment });
  }

  const settled: GameState = { ...draft, basket, paintedPerColor: painted };
  for (const color of waitingColors(settled)) {
    if (waitingBefore.has(color)) continue;
    const tiles = basket.filter((entry) => entry.tile.color === color).map((entry) => entry.tile);
    events.push({ type: 'tripleWaiting', color, tiles });
  }

  if (isMosaicComplete(level, painted)) {
    events.push({ type: 'won' });
    return { ...settled, status: 'won' };
  }
  const stuck = boardTileCount(settled) === 0;
  if (isBasketOverflowing(basket.length, settled.capacity) || stuck) {
    events.push({ type: 'lost' });
    return { ...settled, status: 'lost' };
  }
  return { ...settled, status: 'playing' };
}

export function tapStack(state: GameState, stackIndex: number): Transition | null {
  if (state.status !== 'playing') return null;
  const stack = state.stacks[stackIndex];
  const tile = topTile(state, stackIndex);
  if (!stack || !tile) return null;

  const stacks = state.stacks.map((s, i) => (i === stackIndex ? s.slice(0, -1) : s));
  const basketIndex = basketInsertIndex(state.basket, tile.color);
  const basket = [
    ...state.basket.slice(0, basketIndex),
    { tile, origin: stackIndex },
    ...state.basket.slice(basketIndex),
  ];
  const events: GameEvent[] = [{ type: 'tilePicked', tile, fromStack: stackIndex, basketIndex }];
  const next = settle(
    {
      ...state,
      stacks,
      basket,
      moves: state.moves + 1,
      placementLog: [...state.placementLog, tile.id],
    },
    events,
    tile.color,
  );
  return { state: next, events };
}
