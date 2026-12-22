import { BASKET_CAPACITY, TRIPLE_SIZE } from './constants';
import type { PreparedLevel, RevealMode, TileMarks } from './level';
import { revealWindow } from './reveal';
import { isBasketOverflowing, resolveTriplesInPlace } from './rules';

export interface TileRef extends TileMarks {
  readonly id: number;
  readonly color: number;
}

export interface BasketEntry {
  readonly tile: TileRef;
  /** Stack the tile came from; undo puts it back there. */
  readonly origin: number;
}

export type GameStatus = 'playing' | 'won' | 'lost';

/** full: the basket overflowed; cracked: a cracked tile was not taken in time; stuck: no tile can be taken. */
export type LossReason = 'full' | 'cracked' | 'stuck';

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
  /** Taps that count towards cracked tiles; undo takes one back, boosters add none. */
  readonly ticks: number;
  readonly lossReason?: LossReason;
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
  | { type: 'cracksMended'; tiles: TileRef[] }
  | { type: 'sealsBroken'; tiles: TileRef[] }
  | { type: 'won' }
  | { type: 'lost'; reason: LossReason };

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
  const stacks = level.initialStacks.map((stack, s) =>
    stack.map((color, i): TileRef => ({ id: nextId++, color, ...level.initialMarks[s]?.[i] })),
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
    ticks: 0,
    placementLog: [],
  };
}

/** Triples finished so far; seals count down against this. */
export function triplesDone(state: Pick<GameState, 'paintedPerColor'>): number {
  return state.paintedPerColor.reduce((sum, n) => sum + n, 0);
}

/** Triples still needed before a sealed tile can be taken (0 when it is free). */
export function sealLeft(state: GameState, tile: TileRef): number {
  return Math.max(0, (tile.seal ?? 0) - triplesDone(state));
}

/** Taps left before a cracked tile breaks; Infinity for a sound tile. */
export function crackLeft(state: Pick<GameState, 'ticks'>, tile: TileRef): number {
  return tile.crack === undefined ? Infinity : tile.crack - state.ticks;
}

/** A stack can be tapped when it has a top tile and that tile is not sealed. */
export function canTake(state: GameState, stackIndex: number): boolean {
  const tile = topTile(state, stackIndex);
  return tile !== undefined && sealLeft(state, tile) === 0;
}

/** Why the game is over, or null while it can go on. Win is decided before this. */
export function lossReasonOf(state: GameState): LossReason | null {
  if (isBasketOverflowing(state.basket.length, state.capacity)) return 'full';
  if (state.stacks.some((stack) => stack.some((tile) => crackLeft(state, tile) <= 0))) {
    return 'cracked';
  }
  if (!state.stacks.some((_, index) => canTake(state, index))) return 'stuck';
  return null;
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
    return { ...settled, status: 'won', lossReason: undefined };
  }
  const reason = lossReasonOf(settled);
  if (reason) {
    events.push({ type: 'lost', reason });
    return { ...settled, status: 'lost', lossReason: reason };
  }
  return { ...settled, status: 'playing', lossReason: undefined };
}

export function tapStack(state: GameState, stackIndex: number): Transition | null {
  if (state.status !== 'playing') return null;
  const stack = state.stacks[stackIndex];
  const tile = topTile(state, stackIndex);
  if (!stack || !tile || !canTake(state, stackIndex)) return null;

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
      ticks: state.ticks + 1,
      placementLog: [...state.placementLog, tile.id],
    },
    events,
    tile.color,
  );
  return { state: next, events };
}
