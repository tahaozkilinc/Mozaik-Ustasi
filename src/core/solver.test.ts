import { describe, expect, it } from 'vitest';
import { estimateWinRate } from './analysis';
import { CompactGame } from './compact';
import { createGame, tapStack, type GameState } from './game';
import { prepareLevel, REVEAL_MODES } from './level';
import { createRng } from './rng';
import { findMinimumPeak, solveLevel } from './solver';
import { doomedLevel, smallLevel } from './testing/fixtures';

const small = prepareLevel(smallLevel);
const doomed = prepareLevel(doomedLevel);

function replay(state: GameState, moves: number[]): GameState {
  return moves.reduce((current, stack) => tapStack(current, stack)?.state ?? current, state);
}

describe('solver', () => {
  it.each(REVEAL_MODES)('finds a winning line in %s mode', (mode) => {
    const result = solveLevel(small, { mode });
    expect(result.status).toBe('solved');
    expect(replay(createGame(small, mode), result.moves).status).toBe('won');
  });

  it('proves a forced overflow unsolvable', () => {
    expect(solveLevel(doomed, { mode: 'classic' }).status).toBe('unsolvable');
  });

  it('reports the tightest basket it can keep to', () => {
    const result = findMinimumPeak(small, 'classic');
    expect(result.status).toBe('solved');
    expect(result.peak).toBeGreaterThanOrEqual(3);
    expect(result.peak).toBeLessThanOrEqual(5);
  });

  it('honours a peak limit', () => {
    const result = solveLevel(small, { mode: 'classic', peakLimit: 3 });
    if (result.status === 'solved') expect(result.peak).toBe(3);
    else expect(result.status).toBe('unsolvable');
  });
});

describe('compact engine', () => {
  it.each(REVEAL_MODES)('matches the game reducer move for move in %s mode', (mode) => {
    const rng = createRng(7);
    for (let run = 0; run < 50; run++) {
      const compact = new CompactGame(small, mode);
      let state = createGame(small, mode);
      while (state.status === 'playing') {
        const playable = state.stacks.flatMap((stack, index) => (stack.length > 0 ? [index] : []));
        const stack = rng.pick(playable);
        state = tapStack(state, stack)!.state;
        compact.tap(stack);
        expect(compact.occupancy).toBe(state.basket.length);
        expect(compact.won).toBe(state.status === 'won');
        expect(compact.lost).toBe(state.status === 'lost');
      }
    }
  });

  it('undo restores the exact previous state', () => {
    const game = new CompactGame(small, 'orderedReveal');
    const before = game.key();
    const moves = [game.tap(0), game.tap(1), game.tap(2), game.tap(2)];
    for (const move of moves.reverse()) game.undo(move);
    expect(game.key()).toBe(before);
    expect(game.paintedTotal).toBe(0);
  });
});

describe('difficulty playouts', () => {
  it('rates an easy level higher than a doomed one', () => {
    expect(estimateWinRate(small, 'classic', 100, createRng(1))).toBeGreaterThan(0);
    expect(estimateWinRate(doomed, 'classic', 20, createRng(1))).toBe(0);
  });
});
