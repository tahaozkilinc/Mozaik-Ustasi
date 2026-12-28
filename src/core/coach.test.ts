import { describe, expect, it } from 'vitest';
import { coachStep } from './coach';
import { createGame, tapStack, type GameState } from './game';
import { prepareLevel } from './level';
import { smallLevel } from './testing/fixtures';
import levelOne from '../levels/data/level-001.json';
import type { LevelDefinition } from './level';

const small = prepareLevel(smallLevel);

function play(stacks: number[], state: GameState = createGame(small, 'classic')): GameState {
  return stacks.reduce((current, stack) => tapStack(current, stack)?.state ?? current, state);
}

describe('first-level coach', () => {
  it('starts on the colour that shows on most stack tops', () => {
    expect(coachStep(play([]), false)).toEqual({ kind: 'tapFirst', stack: 0 });
  });

  it('then points at another tile of the colour in the basket', () => {
    expect(coachStep(play([0]), false)).toEqual({ kind: 'matchSecond', stack: 1 });
  });

  it('says to take the top tile first when the colour wanted lies under it', () => {
    // Two cobalt tiles in the basket and none left on top: the turquoise above one goes first.
    expect(coachStep(play([0, 1]), false)).toEqual({ kind: 'dig', stack: 1 });
  });

  it('stays quiet once taught, until the basket fills', () => {
    expect(coachStep(play([]), true)).toBeNull();
    expect(coachStep(play([0]), true)).toBeNull();
    expect(coachStep(play([0, 2, 3]), true)).toEqual({ kind: 'basketWarn', stack: 1 });
  });

  it('in the last slot points only at a tile that completes a triple', () => {
    expect(coachStep(play([0, 2, 3, 0]), true)).toEqual({ kind: 'lastSlot', stack: -1 });
  });

  it('teaches a full triple on the real first level', () => {
    let state = createGame(prepareLevel(levelOne as LevelDefinition), 'classic');
    let painted = false;
    for (let move = 0; move < 12 && !painted; move++) {
      const step = coachStep(state, false);
      expect(step, `move ${move}`).not.toBeNull();
      expect(step!.stack, `move ${move}`).toBeGreaterThanOrEqual(0);
      const transition = tapStack(state, step!.stack)!;
      painted = transition.events.some((e) => e.type === 'tripleResolved');
      state = transition.state;
    }
    expect(painted).toBe(true);
    expect(state.status).not.toBe('lost');
  });

  it('says nothing once the level is over', () => {
    const lost = { ...play([]), status: 'lost' as const };
    expect(coachStep(lost, false)).toBeNull();
  });
});
