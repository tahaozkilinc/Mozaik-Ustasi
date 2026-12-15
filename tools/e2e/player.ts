import type { Page } from 'playwright';
import type { GameState } from '../../src/core/game';
import type { RevealMode } from '../../src/core/level';
import { dailyLevel } from '../../src/core/daily';
import { prepareLevel, type LevelDefinition } from '../../src/core/level';
import { solveLevel } from '../../src/core/solver';
import { readLevels } from '../levelFiles';

const TAP_GAP_MS = 110;
const SETTLE_TIMEOUT_MS = 15_000;

const levels = readLevels();

function solve(definition: LevelDefinition, mode: RevealMode): number[] {
  const result = solveLevel(prepareLevel(definition), { mode, nodeBudget: 2_000_000 });
  if (result.status !== 'solved') throw new Error(`${definition.id} not solved in ${mode}`);
  return result.moves;
}

/** Tap order that wins the level, from the same solver that verified it. */
export function solution(levelNumber: number, mode: RevealMode): number[] {
  const definition = levels.find((level) => level.number === levelNumber);
  if (!definition) throw new Error(`level ${levelNumber} missing`);
  return solve(definition, mode);
}

/** The daily mosaic is rebuilt here from the same date key the browser used. */
export function dailySolution(key: string, mode: RevealMode): number[] {
  return solve(dailyLevel(key), mode);
}

export async function gameState(page: Page): Promise<GameState> {
  const state = await page.evaluate(() => window.__mozaikTest?.game()?.state());
  if (!state) throw new Error('no game on screen');
  return state;
}

export async function tapStack(page: Page, stack: number): Promise<void> {
  const point = await page.evaluate((index) => window.__mozaikTest?.game()?.tapPoint(index), stack);
  if (!point) throw new Error(`stack ${stack} has no top tile`);
  await page.touchscreen.tap(point.x, point.y);
  await page.waitForTimeout(TAP_GAP_MS);
}

export async function waitSettled(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__mozaikTest?.game()?.settled() ?? true, undefined, {
    timeout: SETTLE_TIMEOUT_MS,
  });
}

export async function playMoves(
  page: Page,
  moves: readonly number[],
  onMove?: (index: number) => Promise<void>,
): Promise<void> {
  for (const [index, stack] of moves.entries()) {
    await tapStack(page, stack);
    await onMove?.(index);
  }
}

/**
 * Fills the basket with colours that cannot pair up, the quickest honest way to lose:
 * always pick the top tile whose colour is least represented in the basket.
 */
export async function playToLose(page: Page): Promise<number> {
  let taps = 0;
  for (;;) {
    const state = await gameState(page);
    if (state.status !== 'playing') return taps;
    const inBasket = new Map<number, number>();
    for (const entry of state.basket)
      inBasket.set(entry.tile.color, (inBasket.get(entry.tile.color) ?? 0) + 1);
    let best = -1;
    let bestScore = Infinity;
    state.stacks.forEach((stack, index) => {
      const top = stack[stack.length - 1];
      if (!top) return;
      const score = inBasket.get(top.color) ?? 0;
      if (score < bestScore) {
        bestScore = score;
        best = index;
      }
    });
    if (best < 0) return taps;
    await tapStack(page, best);
    taps++;
  }
}
