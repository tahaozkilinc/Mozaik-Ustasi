import { describe, expect, it } from 'vitest';
import { addExtraSlot, rescue, shuffleBoard, undoLastTap } from './boosters';
import { CompactGame } from './compact';
import {
  canTake,
  crackLeft,
  createGame,
  lossReasonOf,
  sealLeft,
  tapStack,
  type GameState,
} from './game';
import { countMarks, prepareLevel, validateLevel, type MarkDefinition } from './level';
import { liftGold } from './generation/marks';
import { createRng } from './rng';
import { solveLevel } from './solver';
import { makeLevel, smallLevel } from './testing/fixtures';

/** smallLevel wins with this order; its first triple lands on the fourth tap. */
const WINNING_ORDER = [0, 1, 2, 2, 0, 3, 3, 3, 4, 4, 1, 1];

function withMarks(marks: MarkDefinition[]) {
  return prepareLevel({ ...smallLevel, marks });
}

function tapAll(state: GameState, stacks: number[]): GameState {
  return stacks.reduce((current, stack) => {
    const transition = tapStack(current, stack);
    if (!transition) throw new Error(`tap on stack ${stack} was rejected`);
    return transition.state;
  }, state);
}

describe('level marks', () => {
  it('rejects marks off the board, doubled or without a count', () => {
    const errors = validateLevel({
      ...smallLevel,
      marks: [
        { stack: 9, depth: 0, kind: 'gold' },
        { stack: 0, depth: 0, kind: 'seal' },
        { stack: 0, depth: 0, kind: 'gold' },
      ],
    });
    expect(errors.join(' ')).toMatch(/outside the board/);
    expect(errors.join(' ')).toMatch(/needs a positive count/);
    expect(errors.join(' ')).toMatch(/two marks/);
  });

  it('puts each mark on the tile it names', () => {
    const level = withMarks([
      { stack: 1, depth: 1, kind: 'crack', value: 4 },
      { stack: 3, depth: 0, kind: 'seal', value: 1 },
      { stack: 0, depth: 1, kind: 'gold' },
    ]);
    const state = createGame(level, 'classic');
    expect(state.stacks[1]?.[1]).toMatchObject({ color: 2, crack: 4 });
    expect(state.stacks[3]?.[2]).toMatchObject({ color: 2, seal: 1 });
    expect(state.stacks[0]?.[0]).toMatchObject({ color: 1, gold: true });
    expect(countMarks(level.definition)).toEqual({ gold: 1, seal: 1, crack: 1, mystery: 0 });
  });
});

describe('sealed tiles', () => {
  const level = withMarks([{ stack: 3, depth: 0, kind: 'seal', value: 1 }]);

  it('cannot be taken until enough triples are finished', () => {
    let state = createGame(level, 'classic');
    expect(canTake(state, 3)).toBe(false);
    expect(sealLeft(state, state.stacks[3]!.at(-1)!)).toBe(1);
    expect(tapStack(state, 3)).toBeNull();
    state = tapAll(state, [0, 1, 2, 2]);
    expect(canTake(state, 3)).toBe(true);
    expect(tapAll(state, WINNING_ORDER.slice(4)).status).toBe('won');
  });

  it('end the game when nothing can be taken, and a rescue breaks them', () => {
    const allSealed = withMarks(
      [0, 1, 2, 3, 4].map((stack) => ({ stack, depth: 0, kind: 'seal' as const, value: 2 })),
    );
    const state = { ...createGame(allSealed, 'classic'), status: 'lost' as const };
    expect(lossReasonOf(state)).toBe('stuck');
    const rescued = rescue({ ...state, lossReason: 'stuck' });
    expect(rescued?.state.status).toBe('playing');
    expect(rescued?.events.some((e) => e.type === 'sealsBroken')).toBe(true);
    expect([0, 1, 2, 3, 4].every((s) => canTake(rescued!.state, s))).toBe(true);
  });
});

describe('cracked tiles', () => {
  const level = withMarks([{ stack: 1, depth: 1, kind: 'crack', value: 3 }]);

  it('are safe once taken in time', () => {
    const state = tapAll(createGame(level, 'classic'), [1, 1]);
    expect(state.status).toBe('playing');
    expect(state.basket.some((e) => e.tile.crack === 3)).toBe(true);
  });

  it('break and end the game when their tap passes', () => {
    let state = tapAll(createGame(level, 'classic'), [0, 2]);
    expect(crackLeft(state, state.stacks[1]![1]!)).toBe(1);
    const last = tapStack(state, 2)!;
    expect(last.state.status).toBe('lost');
    expect(last.state.lossReason).toBe('cracked');
    expect(last.events).toContainEqual({ type: 'lost', reason: 'cracked' });
    state = last.state;
    expect(addExtraSlot(state)).toBeNull();
    const rescued = rescue(state)!;
    expect(rescued.state.status).toBe('playing');
    expect(crackLeft(rescued.state, rescued.state.stacks[1]![1]!)).toBeGreaterThan(1);
  });

  it('count undone taps back', () => {
    const state = tapAll(createGame(level, 'classic'), [0, 2]);
    expect(undoLastTap(state)?.state.ticks).toBe(1);
  });
});

describe('the solver and the compact game with marks', () => {
  it('find a win that respects seals and cracks', () => {
    const level = withMarks([
      { stack: 3, depth: 0, kind: 'seal', value: 1 },
      { stack: 1, depth: 1, kind: 'crack', value: 3 },
    ]);
    // orderedReveal paints turquoise first here, so the sealed turquoise top only fits classic.
    const crackOnly = withMarks([{ stack: 1, depth: 1, kind: 'crack', value: 3 }]);
    for (const [mode, board] of [
      ['classic', level],
      ['orderedReveal', crackOnly],
    ] as const) {
      const result = solveLevel(board, { mode });
      expect(result.status, mode).toBe('solved');
      expect(tapAll(createGame(board, mode), result.moves).status, mode).toBe('won');
    }
    expect(solveLevel(level, { mode: 'orderedReveal' }).status).toBe('unsolvable');
  });

  it('prove a level lost when a crack cannot be reached in time', () => {
    const level = withMarks([{ stack: 1, depth: 2, kind: 'crack', value: 2 }]);
    expect(solveLevel(level, { mode: 'classic' }).status).toBe('unsolvable');
    expect(new CompactGame(level, 'classic').doomed).toBe(true);
  });

  it('agree with the game about which stacks can be taken', () => {
    const level = withMarks([{ stack: 3, depth: 0, kind: 'seal', value: 1 }]);
    const compact = new CompactGame(level, 'classic');
    let state = createGame(level, 'classic');
    for (const stack of WINNING_ORDER) {
      for (let s = 0; s < 5; s++) expect(compact.canTake(s)).toBe(canTake(state, s));
      compact.tap(stack);
      state = tapStack(state, stack)!.state;
    }
    expect(compact.won).toBe(true);
  });
});

describe('shuffle with marks', () => {
  it('keeps every mark and leaves cracked tiles reachable in time', () => {
    const level = prepareLevel(
      makeLevel({
        palette: ['cobalt', 'coral', 'turquoise'],
        mosaic: ['11211', '13331', '12321', '13331', '11211'],
        board: smallLevel.board,
      }),
    );
    const marked = prepareLevel({
      ...level.definition,
      marks: [
        { stack: 1, depth: 2, kind: 'crack', value: 6 },
        { stack: 0, depth: 1, kind: 'gold' },
      ],
    });
    for (let seed = 1; seed <= 20; seed++) {
      const state = createGame(marked, 'classic');
      const shuffled = shuffleBoard(state, createRng(seed));
      if (!shuffled) continue;
      const tiles = shuffled.state.stacks.flat();
      expect(tiles.filter((t) => t.crack === 6)).toHaveLength(1);
      expect(tiles.filter((t) => t.gold)).toHaveLength(1);
      shuffled.state.stacks.forEach((stack) =>
        stack.forEach((tile, index) => {
          if (tile.crack !== undefined) {
            expect(stack.length - index).toBeLessThanOrEqual(crackLeft(shuffled.state, tile));
          }
        }),
      );
    }
  });
});

describe('gold on show', () => {
  it('lifts half the gold to top tiles, never onto a marked tile, and is stable', () => {
    const marks = [
      { stack: 0, depth: 2, kind: 'gold' as const },
      { stack: 1, depth: 1, kind: 'gold' as const },
      { stack: 1, depth: 0, kind: 'seal' as const, value: 1 },
      { stack: 2, depth: 3, kind: 'gold' as const },
      { stack: 3, depth: 1, kind: 'gold' as const },
    ];
    const lifted = liftGold(marks, 4);
    const gold = lifted.filter((mark) => mark.kind === 'gold');
    expect(gold.filter((mark) => mark.depth === 0).map((mark) => mark.stack)).toEqual([0, 2]);
    // The sealed top keeps its seal; that stack's gold went to the first free top instead.
    expect(lifted.filter((mark) => mark.stack === 1)).toEqual([
      { stack: 1, depth: 0, kind: 'seal', value: 1 },
    ]);
    expect(gold).toHaveLength(4);
    expect(liftGold(lifted, 4)).toEqual(lifted);
  });

  it('leaves gold buried when every top tile is taken', () => {
    const marks = [
      { stack: 0, depth: 0, kind: 'seal' as const, value: 2 },
      { stack: 0, depth: 3, kind: 'gold' as const },
      { stack: 1, depth: 0, kind: 'crack' as const, value: 9 },
    ];
    expect(liftGold(marks, 2)).toEqual(marks);
  });
});
