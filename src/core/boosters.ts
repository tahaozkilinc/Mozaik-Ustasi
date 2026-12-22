import { MAX_BASKET_CAPACITY } from './constants';
import {
  basketCounts,
  canTake,
  crackLeft,
  lossReasonOf,
  settle,
  triplesDone,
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
import { resolveTriplesInPlace } from './rules';

export const BOOSTER_KINDS = ['undo', 'shuffle', 'extraSlot', 'masterHand'] as const;
export type BoosterKind = (typeof BOOSTER_KINDS)[number];

/** A shuffle is a rescue, so it deals the friendliest arrangement it can find. */
const SHUFFLE_PROFILE: SequenceProfile = { decoyRate: 0 };
/** Deals tried before a shuffle gives up on placing sealed and cracked tiles. */
const SHUFFLE_ATTEMPTS = 16;
/** Taps a cracked tile gets back when the player continues after it broke. */
export const CRACK_REPAIR_TAPS = 6;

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
  const ticks = Math.max(0, state.ticks - 1);
  return { state: { ...state, stacks, basket, placementLog, ticks }, events };
}

export function addExtraSlot(state: GameState): Transition | null {
  if (state.status === 'won' || state.capacity >= MAX_BASKET_CAPACITY) return null;
  // One more slot only revives a game the full basket ended; other losses need a rescue.
  if (state.status === 'lost' && state.lossReason !== 'full') return null;
  const capacity = state.capacity + 1;
  const events: GameEvent[] = [{ type: 'capacityChanged', capacity }];
  return { state: { ...state, capacity, status: 'playing', lossReason: undefined }, events };
}

/** Whether "continue" after a loss can put the game back on its feet. */
export function canRescue(state: GameState): boolean {
  return state.status === 'lost' && rescue(state) !== null;
}

/**
 * Continue after a loss: whatever ended the game is mended at once. A full basket gets a
 * slot, a cracked tile gets a few taps back, and when nothing can be taken the seals on
 * the top tiles break.
 */
export function rescue(state: GameState): Transition | null {
  if (state.status !== 'lost') return null;
  const events: GameEvent[] = [];
  let next: GameState = state;
  if (next.basket.length >= next.capacity) {
    if (next.capacity >= MAX_BASKET_CAPACITY) return null;
    next = { ...next, capacity: next.capacity + 1 };
    events.push({ type: 'capacityChanged', capacity: next.capacity });
  }
  const mended: TileRef[] = [];
  let stacks: (readonly TileRef[])[] = next.stacks.map((stack) =>
    stack.map((tile) => {
      if (crackLeft(next, tile) > 0) return tile;
      const fixed = { ...tile, crack: next.ticks + CRACK_REPAIR_TAPS };
      mended.push(fixed);
      return fixed;
    }),
  );
  if (mended.length > 0) events.push({ type: 'cracksMended', tiles: mended });
  next = { ...next, stacks };
  if (!next.stacks.some((_, index) => canTake(next, index))) {
    const freed: TileRef[] = [];
    stacks = next.stacks.map((stack) => {
      const top = stack[stack.length - 1];
      if (!top || top.seal === undefined) return stack;
      const free: TileRef = { ...top, seal: undefined };
      freed.push(free);
      return [...stack.slice(0, -1), free];
    });
    if (freed.length > 0) events.push({ type: 'sealsBroken', tiles: freed });
    next = { ...next, stacks };
  }
  if (lossReasonOf(next) !== null) return null;
  return { state: { ...next, status: 'playing', lossReason: undefined }, events };
}

export function shuffleBoard(state: GameState, rng: Rng): Transition | null {
  if (state.status !== 'playing') return null;
  const heights = state.stacks.map((stack) => stack.length);
  const boardTiles = state.stacks.flat();
  if (boardTiles.length < 2) return null;

  const remaining = Array.from({ length: state.level.colorCount }, () => 0);
  for (const tile of boardTiles) remaining[tile.color] = (remaining[tile.color] ?? 0) + 1;
  // Each attempt builds a new winning order; sealed and cracked tiles must fit into it.
  for (let attempt = 0; attempt < SHUFFLE_ATTEMPTS; attempt++) {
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
    const tiles = assignTiles(state, sequence, boardTiles);
    if (!tiles) continue;
    const placement: number[] = [];
    dealSequence(sequence, heights, rng, placement);
    const stacks: TileRef[][] = heights.map(() => []);
    // placement[i] is the stack of the i-th tap; stacks fill top first, so prepend.
    tiles.forEach((tile, i) => stacks[placement[i] ?? 0]?.unshift(tile));
    return { state: { ...state, stacks }, events: [{ type: 'boardShuffled' }] };
  }
  return null;
}

/**
 * Chooses which tile goes to each tap of a new winning order: cracked tiles to the
 * earliest taps of their colour, sealed tiles to the latest, so both stay takeable in
 * time. Returns null when that is impossible.
 */
function assignTiles(
  state: GameState,
  sequence: readonly number[],
  boardTiles: readonly TileRef[],
): TileRef[] | null {
  const level = state.level;
  const counts = basketCounts(state.basket, level.colorCount);
  const painted = [...state.paintedPerColor];
  const done = triplesDone(state);
  const triplesBefore: number[] = [];
  let finished = 0;
  for (const color of sequence) {
    triplesBefore.push(finished);
    counts[color] = (counts[color] ?? 0) + 1;
    finished += resolveTriplesInPlace(level, 'orderedReveal', counts, painted, color).length;
  }
  const result: (TileRef | undefined)[] = sequence.map(() => undefined);
  for (let color = 0; color < level.colorCount; color++) {
    const slots = sequence.flatMap((c, i) => (c === color ? [i] : []));
    const own = boardTiles.filter((tile) => tile.color === color);
    const cracked = own.filter((t) => t.crack !== undefined).sort((a, b) => a.crack! - b.crack!);
    const sealed = own.filter((t) => t.seal !== undefined).sort((a, b) => b.seal! - a.seal!);
    const plain = own.filter((t) => t.crack === undefined && t.seal === undefined);
    for (const tile of cracked) {
      const slot = slots.shift();
      if (slot === undefined || state.ticks + slot + 1 > tile.crack!) return null;
      result[slot] = tile;
    }
    for (const tile of sealed) {
      const slot = slots.pop();
      if (slot === undefined || done + (triplesBefore[slot] ?? 0) < tile.seal!) return null;
      result[slot] = tile;
    }
    for (const tile of plain) {
      const slot = slots.shift();
      if (slot === undefined) return null;
      result[slot] = tile;
    }
  }
  return result.every((tile) => tile !== undefined) ? result : null;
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
