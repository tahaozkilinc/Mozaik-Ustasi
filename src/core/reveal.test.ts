import { describe, expect, it } from 'vitest';
import { createGame, openSegments, tapStack, type GameState } from './game';
import { prepareLevel } from './level';
import { isColorOpen, revealWindow } from './reveal';
import { makeLevel } from './testing/fixtures';

// Centre is coral (2), the middle ring cobalt (1), the outer ring turquoise (3).
const rings = prepareLevel(
  makeLevel({
    palette: ['cobalt', 'coral', 'turquoise'],
    mosaic: ['33333', '31113', '31213', '31113', '33333'],
    board: {
      columns: 3,
      rows: 1,
      stacks: [
        { column: 0, row: 0, topToBottom: ['turquoise', 'turquoise', 'turquoise'] },
        { column: 1, row: 0, topToBottom: ['coral', 'coral', 'coral'] },
        { column: 2, row: 0, topToBottom: ['cobalt', 'cobalt', 'cobalt'] },
      ],
    },
  }),
);

function tapTimes(state: GameState, stack: number, times: number): GameState {
  let current = state;
  for (let i = 0; i < times; i++) current = tapStack(current, stack)!.state;
  return current;
}

describe('reveal plan', () => {
  it('orders segments from the centre outwards', () => {
    const colors = rings.segments.map((segment) => segment.color);
    expect(colors).toEqual([1, 0, 2]);
  });

  it('opens the first two segments only', () => {
    const painted = [0, 0, 0];
    expect(revealWindow(rings, painted)).toEqual([0, 1]);
    expect(isColorOpen(rings, painted, 1)).toBe(true);
    expect(isColorOpen(rings, painted, 0)).toBe(true);
    expect(isColorOpen(rings, painted, 2)).toBe(false);
  });
});

describe('orderedReveal', () => {
  it('keeps a triple of a closed colour waiting in the basket', () => {
    const state = tapTimes(createGame(rings, 'orderedReveal'), 0, 3);
    expect(state.basket).toHaveLength(3);
    expect(state.status).toBe('playing');
    expect(openSegments(state)).toEqual([0, 1]);
  });

  it('loses when a waiting triple leaves no room for an open one', () => {
    let state = tapTimes(createGame(rings, 'orderedReveal'), 0, 3);
    state = tapTimes(state, 1, 2);
    expect(state.status).toBe('lost');
  });

  it('cascades when a painted segment opens a waiting colour', () => {
    let state = tapTimes(createGame(rings, 'orderedReveal', 6), 0, 3);
    state = tapTimes(state, 1, 2);
    const last = tapStack(state, 1)!;
    const resolved = last.events.flatMap((e) => (e.type === 'tripleResolved' ? [e.color] : []));
    expect(resolved).toEqual([1, 2]);
    expect(last.state.basket).toHaveLength(0);
    expect(tapTimes(last.state, 2, 3).status).toBe('won');
  });

  it('accepts either open colour first', () => {
    let state = tapTimes(createGame(rings, 'orderedReveal'), 2, 3);
    state = tapTimes(state, 1, 3);
    expect(state.paintedPerColor).toEqual([1, 1, 0]);
    expect(tapTimes(state, 0, 3).status).toBe('won');
  });

  it('resolves the same taps immediately in classic mode', () => {
    const state = tapTimes(createGame(rings, 'classic'), 0, 3);
    expect(state.basket).toHaveLength(0);
    expect(state.paintedPerColor).toEqual([0, 0, 1]);
  });
});
