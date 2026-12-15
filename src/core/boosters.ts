import { MAX_BASKET_CAPACITY } from './constants';
import {
  basketCounts,
  settle,
  type BasketEntry,
  type GameEvent,
  type GameState,
  type TileRef,
  type Transition,
} from './game';
import { dealSequence } from './generation/layout';
import { buildPlayableSequence, type SequenceProfile } from './generation/sequence';
import { revealWindow } from './reveal';
import type { Rng } from './rng';

export const BOOSTER_KINDS = ['undo', 'shuffle', 'extraSlot', 'masterHand'] as const;
export type BoosterKind = (typeof BOOSTER_KINDS)[number];

/** A shuffle is a rescue, so it deals the friendliest arrangement it can find. */
const SHUFFLE_PROFILE: SequenceProfile = { decoyRate: 0 };

function lastUndoableIndex(state: GameState): number {
  for (let i = state.placementLog.length - 1; i >= 0; i--) {
    const id = state.placementLog[i];
    if (state.basket.some((entry) => entry.tile.id === id)) return i;
  }
  return -1;
}

export function undoLastTap(state: GameState): Transition | null {
  if (state.status !== 'playing') return null;
  const logIndex = lastUndoableIndex(state);
  if (logIndex < 0) return null;
  const id = state.placementLog[logIndex];
  const entry = state.basket.find((e) => e.tile.id === id) as BasketEntry;
  const stacks = state.stacks.map((stack, i) =>
    i === entry.origin ? [...stack, entry.tile] : stack,
  );
  const basket = state.basket.filter((e) => e.tile.id !== id);
  const placementLog = state.placementLog.filter((_, i) => i !== logIndex);
  const events: GameEvent[] = [{ type: 'tileReturned', tile: entry.tile, toStack: entry.origin }];
  return { state: { ...state, stacks, basket, placementLog }, events };
}

export function addExtraSlot(state: GameState): Transition | null {
  if (state.status === 'won' || state.capacity >= MAX_BASKET_CAPACITY) return null;
  const capacity = state.capacity + 1;
  const events: GameEvent[] = [{ type: 'capacityChanged', capacity }];
  // A loss is always "basket full", so one more slot is a valid way to continue.
  return { state: { ...state, capacity, status: 'playing' }, events };
}

export function shuffleBoard(state: GameState, rng: Rng): Transition | null {
  if (state.status !== 'playing') return null;
  const heights = state.stacks.map((stack) => stack.length);
  const boardTiles = state.stacks.flat();
  if (boardTiles.length < 2) return null;

  const remaining = Array.from({ length: state.level.colorCount }, () => 0);
  for (const tile of boardTiles) remaining[tile.color] = (remaining[tile.color] ?? 0) + 1;
  const sequence = buildPlayableSequence(
    state.level,
    {
      basketCounts: basketCounts(state.basket, state.level.colorCount),
      painted: state.paintedPerColor,
      remaining,
      capacity: state.capacity,
    },
    SHUFFLE_PROFILE,
    rng,
  );
  if (!sequence) return null;

  const pools = new Map<number, TileRef[]>();
  for (const tile of boardTiles) pools.set(tile.color, [...(pools.get(tile.color) ?? []), tile]);
  const dealt = dealSequence(sequence, heights, rng);
  const stacks = dealt.map((topToBottom) =>
    topToBottom.map((color) => pools.get(color)?.pop() as TileRef).reverse(),
  );
  return { state: { ...state, stacks }, events: [{ type: 'boardShuffled' }] };
}

/** orderedReveal: the colour the mosaic asks for first. Classic: the colour crowding the basket. */
export function masterHandColor(state: GameState): number {
  const { level } = state;
  const unpainted = (color: number): number =>
    (level.segmentsByColor[color]?.length ?? 0) - (state.paintedPerColor[color] ?? 0);
  if (state.mode === 'orderedReveal') {
    const first = revealWindow(level, state.paintedPerColor)[0];
    return first === undefined ? -1 : (level.segments[first]?.color ?? -1);
  }
  const counts = basketCounts(state.basket, level.colorCount);
  let best = -1;
  for (let color = 0; color < level.colorCount; color++) {
    if (unpainted(color) === 0) continue;
    if (
      best < 0 ||
      (counts[color] ?? 0) > (counts[best] ?? 0) ||
      ((counts[color] ?? 0) === (counts[best] ?? 0) && unpainted(color) > unpainted(best))
    ) {
      best = color;
    }
  }
  return best;
}

export function useMasterHand(state: GameState): Transition | null {
  if (state.status !== 'playing') return null;
  const color = masterHandColor(state);
  if (color < 0) return null;

  const fromBoard: { tile: TileRef; stack: number }[] = [];
  const stacks = state.stacks.map((stack, index) =>
    stack.filter((tile) => {
      if (tile.color !== color) return true;
      fromBoard.push({ tile, stack: index });
      return false;
    }),
  );
  const fromBasket = state.basket.filter((e) => e.tile.color === color).map((e) => e.tile);
  const basket = state.basket.filter((e) => e.tile.color !== color);
  const painted = [...state.paintedPerColor];
  const segmentIds = state.level.segmentsByColor[color] ?? [];
  const segments = segmentIds.slice(painted[color] ?? 0);
  painted[color] = segmentIds.length;

  const events: GameEvent[] = [{ type: 'colorCleared', color, fromBoard, fromBasket, segments }];
  const next = settle({ ...state, stacks, basket, paintedPerColor: painted }, events);
  return { state: next, events };
}

export function applyBooster(state: GameState, kind: BoosterKind, rng: Rng): Transition | null {
  switch (kind) {
    case 'undo':
      return undoLastTap(state);
    case 'shuffle':
      return shuffleBoard(state, rng);
    case 'extraSlot':
      return addExtraSlot(state);
    case 'masterHand':
      return useMasterHand(state);
  }
}
