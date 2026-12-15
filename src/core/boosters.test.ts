import { describe, expect, it } from 'vitest';
import { addExtraSlot, shuffleBoard, undoLastTap, useMasterHand } from './boosters';
import { createGame, tapStack, type GameState } from './game';
import { prepareLevel, REVEAL_MODES } from './level';
import { createRng } from './rng';
import { solveLevel } from './solver';
import { doomedLevel, smallLevel } from './testing/fixtures';

const small = prepareLevel(smallLevel);

function tapAll(state: GameState, stacks: number[]): GameState {
  return stacks.reduce((current, stack) => tapStack(current, stack)!.state, state);
}

describe('undo', () => {
  it('returns the last tile to the stack it came from', () => {
    const before = tapAll(createGame(small, 'classic'), [0]);
    const after = tapAll(before, [2]);
    const undone = undoLastTap(after)!;
    expect(undone.state.basket).toEqual(before.basket);
    expect(undone.state.stacks).toEqual(before.stacks);
    expect(undone.events[0]).toMatchObject({ type: 'tileReturned', toStack: 2 });
  });

  it('skips tiles already used in a triple', () => {
    const state = tapAll(createGame(small, 'classic'), [2, 0, 1, 2]);
    expect(state.basket.map((e) => e.tile.color)).toEqual([1]);
    const undone = undoLastTap(state)!;
    expect(undone.state.basket).toHaveLength(0);
    expect(undone.state.stacks[2]).toHaveLength(1);
  });

  it('has nothing to undo on an empty basket', () => {
    expect(undoLastTap(createGame(small, 'classic'))).toBeNull();
  });
});

describe('extra slot', () => {
  it('turns a full-basket loss back into play', () => {
    const doomed = prepareLevel(doomedLevel);
    const lost = tapAll(createGame(doomed, 'classic'), [0, 0, 0, 0, 0]);
    expect(lost.status).toBe('lost');
    const resumed = addExtraSlot(lost)!;
    expect(resumed.state.status).toBe('playing');
    expect(resumed.state.capacity).toBe(6);
  });

  it('stops at the maximum capacity', () => {
    let state = createGame(small, 'classic');
    state = addExtraSlot(addExtraSlot(state)!.state)!.state;
    expect(addExtraSlot(state)).toBeNull();
  });
});

describe('shuffle', () => {
  it.each(REVEAL_MODES)('keeps heights and tiles and stays solvable in %s mode', (mode) => {
    const start = tapAll(createGame(small, mode), [0]);
    for (let seed = 1; seed <= 20; seed++) {
      const shuffled = shuffleBoard(start, createRng(seed))!.state;
      expect(shuffled.stacks.map((s) => s.length)).toEqual(start.stacks.map((s) => s.length));
      const ids = (state: GameState): number[] =>
        state.stacks
          .flat()
          .map((t) => t.id)
          .sort((a, b) => a - b);
      expect(ids(shuffled)).toEqual(ids(start));
      expect(solveFrom(shuffled)).not.toBeNull();
    }
  });
});

describe('master hand', () => {
  it('clears every tile of the chosen colour and paints it', () => {
    const state = tapAll(createGame(small, 'classic'), [0]);
    const result = useMasterHand(state)!;
    expect(result.events[0]).toMatchObject({ type: 'colorCleared', color: 0 });
    expect(result.state.stacks.flat().some((t) => t.color === 0)).toBe(false);
    expect(result.state.basket).toHaveLength(0);
    expect(result.state.paintedPerColor[0]).toBe(small.segmentsByColor[0]!.length);
  });

  it('follows the reveal order in orderedReveal mode', () => {
    const state = createGame(small, 'orderedReveal');
    const first = small.segments[0]!.color;
    const result = useMasterHand(state)!;
    expect(result.events[0]).toMatchObject({ type: 'colorCleared', color: first });
  });
});

/** Depth-first search over the real reducer; fine for a twelve-tile board. */
function solveFrom(state: GameState): number[] | null {
  if (state.status === 'won') return [];
  if (state.status === 'lost') return null;
  for (let stack = 0; stack < state.stacks.length; stack++) {
    const next = tapStack(state, stack);
    if (!next) continue;
    const rest = solveFrom(next.state);
    if (rest) return [stack, ...rest];
  }
  return null;
}

describe('solver agrees with reducer search', () => {
  it('both find the small level solvable', () => {
    expect(solveFrom(createGame(small, 'classic'))).not.toBeNull();
    expect(solveLevel(small, { mode: 'classic' }).status).toBe('solved');
  });
});
