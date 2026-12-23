import type { Page } from 'playwright';
import type { CityId } from '../../src/core/meta';
import { playMoves, solution, waitSettled } from '../e2e/player';

/** Steps the store pictures take inside the game: start a level, play part of it, win it. */

export const ENTRANCE_MS = 1400;

export interface SceneSetup {
  /** Levels already won; the play button starts the next one. */
  readonly done: number;
  readonly homeCity?: CityId;
  readonly sky?: 'day' | 'dusk' | 'dawn' | 'night';
}

/** Closes whatever card opened over the board (a booster offer, a streak reward). */
async function clearDialogs(page: Page): Promise<void> {
  for (let i = 0; i < 4; i++) {
    const close = page.locator('[role=dialog] button').first();
    if (!(await close.isVisible().catch(() => false))) return;
    await close.click();
    await page.waitForTimeout(500);
  }
}

export async function startLevel(page: Page): Promise<void> {
  await page.getByTestId('play').click();
  await page.waitForTimeout(ENTRANCE_MS);
  await clearDialogs(page);
}

/** Plays the first part of the level, the way a player would, and waits for it to settle. */
export async function playPart(page: Page, level: number, share: number): Promise<void> {
  const moves = solution(level, 'classic');
  await playMoves(page, moves.slice(0, Math.round(moves.length * share)));
  await waitSettled(page);
  await page.waitForTimeout(700);
}

export async function playAll(page: Page, level: number): Promise<void> {
  await playMoves(page, solution(level, 'classic'));
  await page.getByTestId('win-dialog').waitFor();
  await page.waitForTimeout(3200);
}
