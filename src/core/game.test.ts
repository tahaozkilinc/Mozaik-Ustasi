import { describe, expect, it } from 'vitest';
import { createGame, tapStack, type GameState } from './game';
import { prepareLevel } from './level';
import { doomedLevel, smallLevel } from './testing/fixtures';

const small = prepareLevel(smallLevel);

function tapAll(state: GameState, stacks: number[]): GameState {
  return stacks.reduce((current, stack) => {
    const transition = tapStack(current, stack);
    if (!transition) throw new Error(`tap on stack ${stack} was rejected`);
    return transition.state;
  }, state);
}

const colorsInBasket = (state: GameState): number[] => state.basket.map((e) => e.tile.color);

describe('triple resolution', () => {
  it('resolves three of a colour into a painted segment', () => {
    let state = createGame(small, 'classic');
    state = tapAll(state, [0, 1]);
    expect(colorsInBasket(state)).toEqual([0, 0]);

    const transition = tapStack(tapAll(state, [4]), 4);
    expect(transition).not.toBeNull();
    const resolved = transition!.events.find((e) => e.type === 'tripleResolved');
    expect(resolved).toMatchObject({ type: 'tripleResolved', color: 0 });
    expect(transition!.state.basket.map((e) => e.tile.color)).toEqual([2]);
    expect(transition!.state.paintedPerColor[0]).toBe(1);
  });

  it('groups same-coloured tiles next to each other in the basket', () => {
    const state = tapAll(createGame(small, 'classic'), [0, 2, 1]);
    expect(colorsInBasket(state)).toEqual([0, 0, 1]);
  });

  it('wins once every segment is painted', () => {
    const state = tapAll(createGame(small, 'classic'), [0, 1, 2, 2, 0, 3, 3, 3, 4, 4, 1, 1]);
    expect(state.status).toBe('won');
    expect(state.basket).toHaveLength(0);
  });
});

describe('basket overflow', () => {
  it('loses when the basket fills without a triple', () => {
    const doomed = prepareLevel(doomedLevel);
    const state = tapAll(createGame(doomed, 'classic'), [0, 0, 0, 0, 0]);
    expect(state.basket).toHaveLength(5);
    expect(state.status).toBe('lost');
    expect(tapStack(state, 0)).toBeNull();
  });

  it('ignores taps on empty or unknown stacks', () => {
    const state = createGame(small, 'classic');
    expect(tapStack(state, 99)).toBeNull();
  });
});
