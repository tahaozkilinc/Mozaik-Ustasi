import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices, type Browser, type BrowserContextOptions, type Page } from 'playwright';
import { build, preview } from 'vite';
import { BOOSTER_KINDS } from '../../src/core/boosters';
import { crackLeft, triplesDone } from '../../src/core/game';
import { MARK_INTRO_LEVEL, type RevealMode } from '../../src/core/level';
import { CRACK_REPAIR_TAPS } from '../../src/core/boosters';
import { GOLD_TILE_COINS, TIP_IDS } from '../../src/core/tips';
import { ENERGY_REFILL_COINS, FREE_LEVELS, MAX_ENERGY } from '../../src/core/energy';
import { LEVEL_REWARD_COINS } from '../../src/core/economy';
import { createDefaultSave, type SaveData } from '../../src/core/save';
import { dateKey } from '../../src/core/daily';
import { CITY_IDS, cityStartLevel } from '../../src/core/meta';
import { CHEST_REWARDS, DAILY_GIFTS } from '../../src/core/rewards';
import { readLevels } from '../levelFiles';
import { LOCALES } from '../../src/i18n';
import { findLayoutProblems } from './checks';
import {
  crackingMoves,
  dailySolution,
  gameState,
  playMoves,
  playToLose,
  solution,
  tapStack,
  waitSettled,
} from './player';

// Drives the production build in mobile Chromium: plays levels, loses one on purpose,
// checks offline start-up and both reveal modes, and saves screenshots for review.

const PORT = 4317;
const OUT_DIR = 'artifacts/e2e';
const DOCS_DIR = 'docs/screenshots';
const AUTOPLAY_LEVELS = 5;
const LOSE_LEVEL = 6;
/** First level after which the interstitial policy may show an ad. */
const FIRST_INTERSTITIAL_LEVEL = 21;
const DEV_MENU_TAPS = 7;
/** Fez is the sixth city; each city is 24 levels. */
const FEZ_FIRST_LEVEL = cityStartLevel(CITY_IDS.indexOf('fez'));
const UI_TIMEOUT_MS = 10_000;
/** Longest screen or dialog entrance animation, so screenshots show the settled frame. */
const ENTRANCE_MS = 450;

const MOBILE = { isMobile: true, hasTouch: true } as const;
const DEVICES: { name: string; options: BrowserContextOptions }[] = [
  {
    name: '360x800',
    options: { ...MOBILE, viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 },
  },
  { name: 'pixel-7', options: devices['Pixel 7'] },
  {
    name: '430x932',
    options: { ...MOBILE, viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 },
  },
  // Tablets: the same column, scaled to the screen (src/ui/stage.ts).
  {
    name: 'ipad-820x1180',
    options: { ...MOBILE, viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2 },
  },
  {
    name: 'tablet-land-1280x800',
    options: { ...MOBILE, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 },
  },
];
const PRIMARY = DEVICES[0]!;
/** The few screenshots worth keeping in the repository; everything else stays in artifacts. */
const CURATED = new Set([
  'home-after-5',
  'classic-level-3-play',
  'classic-level-3-win',
  'orderedReveal-level-3-play',
  'fail',
  'booster-offer',
  'screen-cities',
  'home-world-city',
  'tip-seal',
  'crack-urgent',
  'gold-win',
  'fail-cracked',
]);

interface Outcome {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}
const outcomes: Outcome[] = [];

function record(name: string, ok: boolean, detail = ''): void {
  outcomes.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

async function shot(page: Page, device: string, name: string, curated = false): Promise<void> {
  const dir = join(OUT_DIR, device);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${name}.png`);
  await page.screenshot({ path });
  if (curated && CURATED.has(name)) {
    mkdirSync(DOCS_DIR, { recursive: true });
    copyFileSync(path, join(DOCS_DIR, `${name}.png`));
  }
}

async function layoutCheck(page: Page, label: string): Promise<void> {
  const problems = await findLayoutProblems(page);
  record(
    `layout: ${label}`,
    problems.length === 0,
    problems.map((p) => `${p.kind} ${p.detail}`).join('; '),
  );
}

async function openPage(
  browser: Browser,
  options: BrowserContextOptions,
  serviceWorkers: 'allow' | 'block' = 'block',
  locale = 'tr-TR',
): Promise<Page> {
  const context = await browser.newContext({ ...options, locale, serviceWorkers });
  // tsx keeps function names through an __name helper that page-side code does not have.
  await context.addInitScript({ content: 'globalThis.__name = (fn) => fn;' });
  await context.addInitScript(() => localStorage.setItem('mozaik.testHooks', '1'));
  const page = await context.newPage();
  page.on('pageerror', (error) => record('no page errors', false, String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error' && /Content Security Policy/i.test(message.text())) {
      record('no content security policy violations', false, message.text());
    }
  });
  return page;
}

async function seedSave(
  page: Page,
  url: string,
  change: (save: SaveData) => SaveData,
): Promise<void> {
  await page.goto(url);
  // Today's gift counts as taken, so it does not open over the screen a test starts from.
  const save = change({ ...createDefaultSave(), giftDay: 0, giftDate: dateKey(new Date()) });
  await page.evaluate((data) => localStorage.setItem('mozaik.save', data), JSON.stringify(save));
  await page.reload();
}

/** Claims the daily gift if it opened by itself (the first home screen of a session). */
async function takeGiftIfOffered(page: Page): Promise<void> {
  const dialog = page.getByTestId('gift-dialog');
  const opened = await dialog.waitFor({ timeout: 1500 }).then(
    () => true,
    () => false,
  );
  if (opened) {
    await page.getByTestId('gift-claim').click();
    await dialog.waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS });
  }
}

/** A tap on the header's empty middle: a user gesture that starts audio and opens nothing. */
async function tapHeader(page: Page): Promise<void> {
  const box = await page.locator('.home-bar .wordmark').boundingBox();
  if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function readSave(page: Page): Promise<SaveData> {
  const save = await page.evaluate(() => window.__mozaikTest?.save());
  if (!save) throw new Error('test hooks missing');
  return save;
}

async function waitForLevel(page: Page, number: number): Promise<void> {
  const id = `level-${String(number).padStart(3, '0')}`;
  await page.waitForFunction((levelId) => window.__mozaikTest?.game()?.levelId === levelId, id, {
    timeout: UI_TIMEOUT_MS,
  });
  await page.waitForTimeout(300);
  await dismissTips(page);
}

/** Cards for a new tile or booster open with the level; each is read and closed. */
async function dismissTips(page: Page): Promise<string[]> {
  const titles: string[] = [];
  if ((await page.getByTestId('howto-dialog').count()) > 0) {
    titles.push(await page.getByTestId('howto-dialog').locator('h2').innerText());
    await page.getByTestId('howto-ok').click();
    await page.waitForTimeout(300);
  }
  while ((await page.getByTestId('tip-dialog').count()) > 0) {
    titles.push(await page.getByTestId('tip-dialog').locator('h2').innerText());
    await page.getByTestId('tip-ok').click();
    await page.waitForTimeout(300);
  }
  return titles;
}

/**
 * A new player's level 1: the rules card opens first and once; then a hand points at a
 * tile it is safe to take, and the pause panel opens the rules again without leaving.
 */
async function checkLesson(page: Page, device: string, mode: RevealMode): Promise<void> {
  const card = page.getByTestId('howto-dialog');
  await card.waitFor({ timeout: UI_TIMEOUT_MS });
  record(`${device} ${mode}: the rules card opens before level 1`, true);
  await page.getByTestId('howto-ok').click();
  await waitForLevel(page, 1);
  record(
    `${device} ${mode}: the rules card is remembered`,
    (await readSave(page)).seenTips.includes('howto'),
  );
  const hand = page.getByTestId('coach-hand');
  const handShown = await hand.evaluate((el) => !el.classList.contains('hidden'));
  const box = await hand.boundingBox();
  const state = await gameState(page);
  const pointed = box
    ? await page.evaluate(
        ({ x, y }) => {
          const game = window.__mozaikTest?.game();
          if (!game) return -1;
          let best = -1;
          let bestDistance = Infinity;
          game.state().stacks.forEach((_, i) => {
            const p = game.tapPoint(i);
            if (!p) return;
            const d = Math.hypot(p.x - x, p.y - y);
            if (d < bestDistance) {
              bestDistance = d;
              best = i;
            }
          });
          return bestDistance < 40 ? best : -1;
        },
        // The fingertip is at the top left of the drawing (see .coach-hand).
        { x: box.x + 12, y: box.y - 4 },
      )
    : -1;
  record(
    `${device} ${mode}: a hand points at a tile to take in level 1`,
    handShown && pointed >= 0 && state.stacks[pointed] !== undefined,
    `stack ${pointed}`,
  );
  await page.getByTestId('pause').click();
  await page.getByTestId('pause-howto').click();
  await card.waitFor({ timeout: UI_TIMEOUT_MS });
  await page.getByTestId('howto-ok').click();
  await page.waitForTimeout(300);
  record(
    `${device} ${mode}: the pause panel shows the rules again and play goes on`,
    (await page.getByTestId('howto-dialog').count()) === 0 &&
      (await gameState(page)).status === 'playing' &&
      (await gameState(page)).moves === 0,
  );
}

async function winLevel(
  page: Page,
  number: number,
  mode: RevealMode,
  device: string,
  curated: boolean,
): Promise<void> {
  await waitForLevel(page, number);
  const state = await gameState(page);
  record(`L${number} ${mode}: runs in ${mode}`, state.mode === mode, state.mode);
  const moves = solution(number, mode);
  const midpoint = Math.floor(moves.length * 0.6);
  await playMoves(page, moves, async (index) => {
    if (index !== midpoint) return;
    await page.waitForTimeout(160);
    await shot(page, device, `${mode}-level-${number}-play`, curated && number === 3);
  });
  const dialog = page.getByTestId('win-dialog');
  await dialog.waitFor({ timeout: UI_TIMEOUT_MS });
  record(
    `L${number} ${mode}: won in ${moves.length} taps`,
    (await gameState(page)).status === 'won',
  );
  await page.waitForTimeout(ENTRANCE_MS);
  await shot(page, device, `${mode}-level-${number}-win`, curated && number === 3);
  if (number === 1) await layoutCheck(page, `${device} win dialog`);
}

async function playOpeningLevels(
  page: Page,
  mode: RevealMode,
  device: string,
  curated: boolean,
  firstTime = false,
): Promise<void> {
  await page.getByTestId('play').click();
  if (firstTime) await checkLesson(page, device, mode);
  let interstitials = 0;
  for (let number = 1; number <= AUTOPLAY_LEVELS; number++) {
    if (number > 1) {
      await page.getByTestId('win-next').click();
      interstitials += await page.getByTestId('fake-ad').count();
    }
    await winLevel(page, number, mode, device, curated);
    if (number === 1) await layoutCheck(page, `${device} ${mode} game`);
  }
  record(`${device} ${mode}: no interstitial in early levels`, interstitials === 0);
  const save = await readSave(page);
  const expected = Array.from({ length: AUTOPLAY_LEVELS }, (_, i) => i + 1);
  record(
    `${device} ${mode}: progress saved`,
    expected.every((n) => save.completedLevels.includes(n)),
    save.completedLevels.join(','),
  );
}

async function visitScreens(page: Page, device: string, curated: boolean): Promise<void> {
  const screens = ['cities', 'album', 'shop', 'settings'] as const;
  for (const screen of screens) {
    await page.getByTestId(screen).click();
    await page.waitForTimeout(ENTRANCE_MS);
    await shot(page, device, `screen-${screen}`, curated);
    await layoutCheck(page, `${device} ${screen}`);
    await page.getByTestId('back').click();
    await page.waitForTimeout(300);
  }
}

/** On a tablet the column is scaled to fill the screen's height, whole and centred. */
async function stageCheck(page: Page, device: string): Promise<void> {
  const fit = await page.evaluate(() => {
    const app = document.getElementById('app')!;
    const rect = app.getBoundingClientRect();
    return {
      staged: app.classList.contains('staged'),
      wide: window.innerWidth >= 470,
      inside:
        rect.left >= -1 &&
        rect.top >= -1 &&
        rect.right <= window.innerWidth + 1 &&
        rect.bottom <= window.innerHeight + 1,
      fills: rect.height >= window.innerHeight - 2,
      detail: `${Math.round(rect.width)}x${Math.round(rect.height)} in ${window.innerWidth}x${window.innerHeight}`,
    };
  });
  record(
    `${device} stage: ${fit.wide ? 'scaled column fills the screen' : 'phone layout'}`,
    fit.staged === fit.wide && fit.inside && fit.fills,
    fit.detail,
  );
}

async function deviceRun(
  browser: Browser,
  url: string,
  device: (typeof DEVICES)[number],
): Promise<void> {
  const page = await openPage(browser, device.options);
  const curated = device === PRIMARY;
  await page.goto(url);
  await page.getByTestId('play').waitFor();
  await page.waitForTimeout(400);
  await shot(page, device.name, 'home-start', curated);
  await layoutCheck(page, `${device.name} home`);
  await stageCheck(page, device.name);
  await playOpeningLevels(page, 'classic', device.name, curated, true);
  await page.getByTestId('win-home').click();
  await page.waitForTimeout(500);
  await shot(page, device.name, 'home-after-5', curated);
  await visitScreens(page, device.name, curated);
  await page.context().close();
}

async function loseThenWin(browser: Browser, url: string): Promise<void> {
  const device = PRIMARY.name;
  const page = await openPage(browser, PRIMARY.options);
  await seedSave(page, url, (save) => ({ ...save, completedLevels: [1, 2, 3, 4, 5] }));
  await page.getByTestId('play').click();
  await waitForLevel(page, LOSE_LEVEL);

  const taps = await playToLose(page);
  const fail = page.getByTestId('fail-dialog');
  await fail.waitFor({ timeout: UI_TIMEOUT_MS });
  record(
    `L${LOSE_LEVEL}: lost on purpose after ${taps} taps`,
    (await gameState(page)).status === 'lost',
  );
  await page.waitForTimeout(ENTRANCE_MS);
  await shot(page, device, 'fail', true);
  await layoutCheck(page, 'fail dialog');

  await page.getByTestId('fail-ad').click();
  await page.getByTestId('fake-ad').waitFor({ timeout: UI_TIMEOUT_MS });
  await page.waitForTimeout(700);
  await shot(page, device, 'fake-ad', true);
  await page.getByTestId('fake-ad').waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS });
  await waitSettled(page);
  const continued = await gameState(page);
  record(
    'continue after rewarded ad adds a slot',
    continued.status === 'playing' && continued.capacity === 6,
    `capacity ${continued.capacity}`,
  );

  await playToLose(page);
  await fail.waitFor({ timeout: UI_TIMEOUT_MS });
  await page.getByTestId('fail-retry').click();
  await waitForLevel(page, LOSE_LEVEL);
  await waitSettled(page);

  // Undo twice from stock, then a third time through the booster dialog and a rewarded ad.
  const moves = solution(LOSE_LEVEL, 'classic');
  const first = moves[0]!;
  for (let round = 0; round < 3; round++) {
    await tapStack(page, first);
    await page.getByTestId('booster-undo').click();
    if (round === 2) {
      await page.getByTestId('booster-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
      await page.waitForTimeout(ENTRANCE_MS);
      await shot(page, device, 'booster-offer', true);
      await layoutCheck(page, 'booster dialog');
      await page.getByTestId('booster-ad').click();
      await page.getByTestId('fake-ad').waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS });
    }
    await waitSettled(page);
  }
  const reset = await gameState(page);
  record(
    'undo returns tiles to their stacks',
    reset.basket.length === 0,
    `basket ${reset.basket.length}`,
  );

  await playMoves(page, moves);
  await page.getByTestId('win-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
  record(`L${LOSE_LEVEL}: won after retry`, (await gameState(page)).status === 'won');

  const events = await page.evaluate(
    () => window.__mozaikTest?.analytics().map((e) => e.name) ?? [],
  );
  for (const name of [
    'level_start',
    'level_complete',
    'level_fail',
    'booster_used',
    'ad_requested',
    'ad_completed',
  ]) {
    record(`analytics queued ${name}`, events.includes(name as never));
  }
  await page.context().close();
}

async function orderedRevealRun(browser: Browser, url: string): Promise<void> {
  const page = await openPage(browser, PRIMARY.options);
  await page.goto(url);
  await page.getByTestId('settings').click();
  for (let i = 0; i < DEV_MENU_TAPS; i++) await page.getByTestId('version').click();
  await page.getByTestId('dev-menu').waitFor({ timeout: UI_TIMEOUT_MS });
  await page.getByTestId('dev-ordered-reveal').click();
  // The unlock toast fades out first so it does not cover the menu in the screenshot.
  await page.waitForTimeout(2400);
  await shot(page, PRIMARY.name, 'screen-dev-menu', true);
  await layoutCheck(page, 'dev menu');
  const save = await readSave(page);
  record('dev menu switches orderedReveal on', save.flagOverrides.orderedReveal === true);
  await page.getByTestId('back').click();
  await playOpeningLevels(page, 'orderedReveal', PRIMARY.name, true);
  await page.context().close();
}

async function offlineRun(browser: Browser, url: string): Promise<void> {
  const page = await openPage(browser, PRIMARY.options, 'allow');
  await page.goto(url);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  const controlled = await page.evaluate(() => navigator.serviceWorker.controller !== null);
  record('service worker controls the page', controlled);

  await page.context().setOffline(true);
  await page.reload();
  await page.getByTestId('play').waitFor({ timeout: UI_TIMEOUT_MS });
  record('starts with the network off', true);
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('700 16px "El Messiri"');
  });
  record('bundled font available offline', fonts);

  await page.getByTestId('play').click();
  await winLevel(page, 1, 'classic', 'offline', false);
  await page.getByTestId('win-home').click();
  await page.reload();
  await page.getByTestId('play').waitFor({ timeout: UI_TIMEOUT_MS });
  await takeGiftIfOffered(page);
  const save = await readSave(page);
  const label = await page.getByTestId('play').innerText();
  record(
    'offline progress survives a reload',
    save.completedLevels.includes(1),
    `${save.completedLevels.join(',')} / ${label.trim()}`,
  );
  await shot(page, 'offline', 'home-offline');
  await page.getByTestId('settings').click();
  await page.getByTestId('setting-music-volume').waitFor({ timeout: UI_TIMEOUT_MS });
  record('settings show no offline row', (await page.getByTestId('offline-status').count()) === 0);
  await page.context().close();
}

async function monetisationRun(browser: Browser, url: string): Promise<void> {
  const page = await openPage(browser, PRIMARY.options);
  const before = Array.from({ length: FIRST_INTERSTITIAL_LEVEL - 1 }, (_, i) => i + 1);
  await seedSave(page, url, (save) => ({ ...save, completedLevels: before }));
  await page.getByTestId('play').click();
  await winLevel(page, FIRST_INTERSTITIAL_LEVEL, 'classic', PRIMARY.name, false);
  await page.getByTestId('win-next').click();
  const shown = await page
    .getByTestId('fake-ad')
    .waitFor({ timeout: UI_TIMEOUT_MS })
    .then(
      () => true,
      () => false,
    );
  record(`interstitial after level ${FIRST_INTERSTITIAL_LEVEL}`, shown);
  await page.getByTestId('fake-ad').waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS });
  await waitForLevel(page, FIRST_INTERSTITIAL_LEVEL + 1);
  const save = await readSave(page);
  record('interstitial level remembered', save.lastInterstitialLevel === FIRST_INTERSTITIAL_LEVEL);

  await page.getByTestId('pause').click();
  await page.getByTestId('pause-home').click();
  await page.getByTestId('shop').click();
  await page.getByTestId('buy-remove_ads').click();
  await page.getByTestId('purchase-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
  await page.waitForTimeout(ENTRANCE_MS);
  await shot(page, PRIMARY.name, 'purchase-confirm');
  await layoutCheck(page, 'purchase dialog');
  await page.getByTestId('purchase-confirm').click();
  await page.waitForTimeout(ENTRANCE_MS);
  record('remove ads purchase saved', (await readSave(page)).adsRemoved);
  record('remove ads shown as owned', await page.getByTestId('buy-remove_ads').isDisabled());
  await page.context().close();
}

async function dailyRun(browser: Browser, url: string): Promise<void> {
  const page = await openPage(browser, PRIMARY.options);
  await page.goto(url);
  await page.getByTestId('daily').click();
  await page.waitForFunction(
    () => window.__mozaikTest?.game()?.levelId.startsWith('daily-'),
    undefined,
    {
      timeout: UI_TIMEOUT_MS,
    },
  );
  const id = await page.evaluate(() => window.__mozaikTest?.game()?.levelId ?? '');
  const key = id.slice('daily-'.length);
  await page.waitForTimeout(ENTRANCE_MS);
  await shot(page, PRIMARY.name, 'daily-start');
  await playMoves(page, dailySolution(key, 'classic'));
  await page.getByTestId('win-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
  record(`daily mosaic ${key} completed`, (await gameState(page)).status === 'won');
  await page.getByTestId('win-home').click();
  await page.waitForTimeout(ENTRANCE_MS);
  record('daily completion saved', (await readSave(page)).dailyCompleted.includes(key));
  await page.context().close();
}

/** The pause button stops the hourglass: a combo survives a long pause. */
async function pauseRun(browser: Browser, url: string): Promise<void> {
  const page = await openPage(browser, PRIMARY.options);
  await page.goto(url);
  await page.getByTestId('play').click();
  await waitForLevel(page, 1);
  const moves = solution(1, 'classic');
  const tripleAfter = async (from: number): Promise<number> => {
    for (let i = from; i < moves.length; i++) {
      const before = triplesDone(await gameState(page));
      await playMoves(page, [moves[i] as number]);
      await waitSettled(page);
      if (triplesDone(await gameState(page)) > before) return i + 1;
    }
    return moves.length;
  };
  const next = await tripleAfter(0);
  await page.getByTestId('pause').click();
  await page.getByTestId('pause-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
  await page.waitForTimeout(4500);
  await page.getByTestId('pause-resume').click();
  await page.getByTestId('pause-dialog').waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS });
  await tripleAfter(next);
  const combo = await page.evaluate(() => window.__mozaikTest?.game()?.combo() ?? 0);
  record(
    'pause stops the hourglass: the combo goes on after a long pause',
    combo === 2,
    `combo ${combo}`,
  );
  await page.context().close();
}

/**
 * Energy: a level past the free ones takes a point; with none left the energy card opens,
 * the free daily mosaic is one tap away, and a refill for coins starts the level.
 */
async function energyRun(browser: Browser, url: string): Promise<void> {
  const page = await openPage(browser, PRIMARY.options);
  const done = Array.from({ length: FREE_LEVELS + 3 }, (_, i) => i + 1);
  await seedSave(page, url, (save) => ({
    ...save,
    completedLevels: done,
    seenTips: [...TIP_IDS],
    remindersAsked: true,
    energy: 1,
    energyAt: Date.now(),
  }));
  await page.getByTestId('energy').waitFor({ timeout: UI_TIMEOUT_MS });
  await page.getByTestId('play').click();
  await waitForLevel(page, done.length + 1);
  record('starting a level spends one energy', (await readSave(page)).energy === 0);

  await page.goto(url);
  await page.getByTestId('play').click();
  const card = page.getByTestId('energy-dialog');
  await card.waitFor({ timeout: UI_TIMEOUT_MS });
  await page.waitForTimeout(400);
  await shot(page, PRIMARY.name, 'energy-empty', true);
  await layoutCheck(page, 'energy card');
  await page.getByTestId('energy-daily').click();
  await page.waitForFunction(
    () => window.__mozaikTest?.game()?.levelId.startsWith('daily-'),
    undefined,
    {
      timeout: UI_TIMEOUT_MS,
    },
  );
  record('out of energy: the daily mosaic is free', (await readSave(page)).energy === 0);

  await page.goto(url);
  const coins = (await readSave(page)).coins;
  await page.getByTestId('play').click();
  await card.waitFor({ timeout: UI_TIMEOUT_MS });
  await page.getByTestId('energy-refill').click();
  await waitForLevel(page, done.length + 1);
  const after = await readSave(page);
  record(
    'refill for coins fills the bar and starts the level',
    after.coins === coins - ENERGY_REFILL_COINS && after.energy === MAX_ENERGY - 1,
    `${after.coins} coins, ${after.energy} energy`,
  );

  // Out of energy again: a rewarded ad gives one point and the level starts on it.
  await seedSave(page, url, (save) => ({
    ...save,
    completedLevels: done,
    seenTips: [...TIP_IDS],
    remindersAsked: true,
    energy: 0,
    energyAt: Date.now(),
  }));
  await page.getByTestId('play').click();
  await card.waitFor({ timeout: UI_TIMEOUT_MS });
  await page.getByTestId('energy-ad').click();
  await page.getByTestId('fake-ad').waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS });
  await waitForLevel(page, done.length + 1);
  record(
    'out of energy: a rewarded ad gives one point and starts the level',
    (await readSave(page)).energy === 0,
  );

  // The album: a finished mosaic plays again from there.
  await page.goto(url);
  await page.getByTestId('album').click();
  await page.getByTestId('album-level-3').click();
  await waitForLevel(page, 3);
  record('album: a finished mosaic can be played again', true);
  await page.context().close();
}

/** A player deep in the world tour: city choice on the home screen and music per city. */
async function worldRun(browser: Browser, url: string): Promise<void> {
  const page = await openPage(browser, PRIMARY.options);
  const reachedFez = Array.from({ length: FEZ_FIRST_LEVEL + 3 }, (_, i) => i + 1);
  await seedSave(page, url, (save) => ({ ...save, completedLevels: reachedFez }));
  await page.getByTestId('play').waitFor({ timeout: UI_TIMEOUT_MS });
  const music = (): Promise<string | null> =>
    page.evaluate(() => window.__mozaikTest?.music() ?? null);
  // Audio may only start after a gesture; tap the header's empty middle.
  await tapHeader(page);
  await page.waitForTimeout(300);
  record('home plays the current city', (await music()) === 'fez', String(await music()));
  await page.waitForTimeout(ENTRANCE_MS);
  await shot(page, PRIMARY.name, 'home-world-city', true);
  await layoutCheck(page, 'home in a world city');

  await page.getByTestId('cities').click();
  await page.getByTestId('home-city-ottoman').click();
  record('choosing a home city plays its music', (await music()) === 'ottoman');
  await page.getByTestId('back').click();
  const heroCity = await page.locator('.hero-city').innerText();
  record('home shows the chosen city', heroCity.includes('Osmanl'), heroCity);
  record('home city saved', (await readSave(page)).homeCity === 'ottoman');

  await page.getByTestId('play').click();
  await waitForLevel(page, FEZ_FIRST_LEVEL + 4);
  record('a level plays the music of its own city', (await music()) === 'fez');
  await page.getByTestId('pause').click();
  await page.getByTestId('pause-home').click();
  await page.getByTestId('play').waitFor({ timeout: UI_TIMEOUT_MS });
  record('back home the home city plays again', (await music()) === 'ottoman');

  await page.getByTestId('music-toggle').click();
  record('music toggle silences the music', (await music()) === null);
  record('music setting saved', (await readSave(page)).settings.music === false);
  await page.reload();
  await tapHeader(page);
  await page.waitForTimeout(300);
  record('music stays off after a reload', (await music()) === null);
  await page.context().close();
}

async function localeSweep(browser: Browser, url: string): Promise<void> {
  for (const locale of LOCALES) {
    const page = await openPage(browser, PRIMARY.options, 'block', locale);
    await seedSave(page, url, (save) => ({
      ...save,
      settings: { ...save.settings, language: locale },
      boosters: Object.fromEntries(BOOSTER_KINDS.map((kind) => [kind, 0])) as SaveData['boosters'],
      completedLevels: levelsUpTo(MARK_INTRO_LEVEL.gold - 1),
    }));
    await page.getByTestId('play').waitFor({ timeout: UI_TIMEOUT_MS });
    await page.waitForTimeout(ENTRANCE_MS);
    await layoutCheck(page, `${locale} home`);
    await shot(page, 'locales', `${locale}-home`);
    for (const screen of ['shop', 'settings'] as const) {
      await page.getByTestId(screen).click();
      await page.waitForTimeout(350);
      await layoutCheck(page, `${locale} ${screen}`);
      await page.getByTestId('back').click();
    }
    await page.getByTestId('play').click();
    await page.getByTestId('tip-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
    await page.waitForTimeout(ENTRANCE_MS);
    await layoutCheck(page, `${locale} tip card`);
    await shot(page, 'locales', `${locale}-tip`);
    await waitForLevel(page, MARK_INTRO_LEVEL.gold);
    await layoutCheck(page, `${locale} game`);
    await page.getByTestId('booster-shuffle').click();
    await page.getByTestId('booster-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
    await page.waitForTimeout(ENTRANCE_MS);
    await layoutCheck(page, `${locale} booster dialog`);
    await shot(page, 'locales', `${locale}-booster`);
    await page.context().close();
  }
}

/**
 * The loops that bring a player back: the daily gift on the first home screen, the star
 * chest, the master's streak with its free boosters, the hard-level warning and the near
 * miss on the fail panel.
 */
async function goalsRun(browser: Browser, url: string): Promise<void> {
  const page = await openPage(browser, PRIMARY.options);
  const firstHard = readLevels().find((l) => l.difficulty === 'hard')!.number;
  const done = Array.from({ length: firstHard - 1 }, (_, i) => i + 1);
  const threeStars = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [String(i + 1), { score: 1500, stars: 3 }]),
  );
  await page.goto(url);
  await page.evaluate(
    (data) => localStorage.setItem('mozaik.save', data),
    JSON.stringify({
      ...createDefaultSave(),
      completedLevels: done,
      levelRecords: threeStars,
      winStreak: 3,
    }),
  );
  await page.reload();
  const gift = page.getByTestId('gift-dialog');
  const giftShown = await gift.waitFor({ timeout: UI_TIMEOUT_MS }).then(
    () => true,
    () => false,
  );
  record('daily gift opens on the first home screen of the day', giftShown);
  await page.waitForTimeout(ENTRANCE_MS);
  await shot(page, PRIMARY.name, 'goal-gift');
  await layoutCheck(page, 'daily gift');
  const coins = (await readSave(page)).coins;
  await page.getByTestId('gift-claim').click();
  await gift.waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS });
  const afterGift = await readSave(page);
  record(
    'claiming the gift pays the first day',
    afterGift.coins === coins + DAILY_GIFTS[0]!.coins && afterGift.giftDay === 0,
    `${coins} -> ${afterGift.coins}`,
  );
  record(
    'a taken gift leaves the home screen',
    (await page.getByTestId('goal-gift').count()) === 0,
  );

  record(
    'a hard level is marked on the play button',
    (await page.getByTestId('play-hard').count()) === 1,
  );
  const chestPill = page.getByTestId('goal-chest');
  record(
    'a full star chest glows',
    (await chestPill.getAttribute('class'))?.includes('ready') ?? false,
  );
  await page.waitForTimeout(ENTRANCE_MS);
  await shot(page, PRIMARY.name, 'home-goals');
  await layoutCheck(page, 'home with goals');
  await chestPill.click();
  await page.getByTestId('chest-open').click();
  const afterChest = await readSave(page);
  record(
    'the chest pays what it showed',
    afterChest.chestsOpened === 1 &&
      afterChest.coins === afterGift.coins + CHEST_REWARDS[0]!.coins &&
      afterChest.boosters.undo === afterGift.boosters.undo + 1,
    `coins ${afterChest.coins}, undo ${afterChest.boosters.undo}`,
  );
  const streakText = await page.getByTestId('goal-streak').innerText();
  record('the streak shows on the home screen', streakText.includes('3'), streakText.trim());

  await page.getByTestId('play').click();
  await waitForLevel(page, firstHard);
  const intro = page.getByTestId('level-intro');
  record(
    'a hard level with a streak opens with both notices',
    (await page.getByTestId('intro-hard').count()) === 1 &&
      (await page.getByTestId('intro-streak').count()) === 1,
  );
  await shot(page, PRIMARY.name, 'level-intro');
  await intro.waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS });
  const undoBadge = page.getByTestId('booster-undo').locator('.count');
  record(
    'streak boosters are added for this level',
    (await undoBadge.innerText()) === String(afterChest.boosters.undo + 1) &&
      ((await undoBadge.getAttribute('class')) ?? '').includes('gift'),
    await undoBadge.innerText(),
  );
  const extraBadge = page.getByTestId('booster-extraSlot').locator('.count');
  await tapStack(page, solution(firstHard, 'classic')[0]!);
  await waitSettled(page);
  await page.getByTestId('booster-extraSlot').click();
  await waitSettled(page);
  record(
    'a gift booster is used before the stock',
    (await readSave(page)).boosters.extraSlot === afterChest.boosters.extraSlot &&
      (await gameState(page)).capacity === 6,
    `badge ${await extraBadge.innerText()}`,
  );

  // Paint a little of the mosaic first, so the fail panel has a near miss to show.
  for (const stack of solution(firstHard, 'classic').slice(1)) {
    await tapStack(page, stack);
    await waitSettled(page);
    if ((await gameState(page)).paintedPerColor.some((n) => n > 0)) break;
  }
  await playToLose(page);
  const fail = page.getByTestId('fail-dialog');
  await fail.waitFor({ timeout: UI_TIMEOUT_MS });
  record(
    'the fail panel shows how far the mosaic got',
    (await page.getByTestId('fail-progress').count()) === 1,
  );
  record(
    'the fail panel warns about the streak',
    (await page.getByTestId('fail-streak').count()) === 1,
  );
  await page.waitForTimeout(ENTRANCE_MS);
  await shot(page, PRIMARY.name, 'fail-streak');
  await layoutCheck(page, 'fail with streak');
  await page.getByTestId('fail-retry').click();
  await waitForLevel(page, firstHard);
  record('giving up resets the streak', (await readSave(page)).winStreak === 0);
  await page.context().close();
}

/** A finger that lands on a tile and slides off before lifting takes nothing. */
async function slideOffRun(browser: Browser, url: string): Promise<void> {
  const page = await openPage(browser, PRIMARY.options);
  await page.goto(url);
  await page.getByTestId('play').click();
  await waitForLevel(page, 1);
  await waitSettled(page);
  const first = solution(1, 'classic')[0]!;
  const point = await page.evaluate((index) => window.__mozaikTest?.game()?.tapPoint(index), first);
  if (!point) throw new Error('no tile to press');
  const session = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
  await touch('touchStart', point.x, point.y);
  await touch('touchMove', point.x, point.y - 160);
  await touch('touchMove', point.x, point.y - 320);
  await touch('touchEnd', point.x, point.y - 320);
  await page.waitForTimeout(300);
  const afterSlide = (await gameState(page)).moves;
  record('touch, slide off and lift takes no tile', afterSlide === 0, `moves ${afterSlide}`);
  await touch('touchStart', point.x, point.y);
  await touch('touchMove', point.x, point.y - 160);
  await touch('touchMove', point.x, point.y);
  await touch('touchEnd', point.x, point.y);
  await page.waitForTimeout(300);
  const afterReturn = (await gameState(page)).moves;
  record(
    'sliding back onto the tile before lifting takes it',
    afterReturn === 1,
    `moves ${afterReturn}`,
  );
  await page.context().close();
}

const PHONE_DIR = 'artifacts/phone-dist';

/** The phone bundle (vite --mode native) carries none of the development tools. */
async function phoneBuildRun(browser: Browser): Promise<void> {
  await build({
    mode: 'native',
    logLevel: 'warn',
    build: { outDir: PHONE_DIR, emptyOutDir: true },
  });
  const html = readFileSync(join(PHONE_DIR, 'index.html'), 'utf8');
  record(
    'phone build: content security policy first in the page',
    /<head>\s*<meta http-equiv="Content-Security-Policy" content="default-src &#39;self&#39;; script-src &#39;self&#39;;/.test(
      html,
    ),
  );
  record('phone build: no service worker', !existsSync(join(PHONE_DIR, 'sw.js')));
  const server = await preview({
    mode: 'native',
    build: { outDir: PHONE_DIR },
    preview: { port: PORT + 1, strictPort: true },
    logLevel: 'warn',
  });
  try {
    // openPage sets the storage flag that turns test hooks on in the web build.
    const page = await openPage(browser, PRIMARY.options);
    await page.goto(`http://localhost:${PORT + 1}/`);
    await page.getByTestId('play').waitFor({ timeout: UI_TIMEOUT_MS });
    record(
      'phone build: no test hooks, even when asked for',
      await page.evaluate(() => window.__mozaikTest === undefined),
    );
    await page.getByTestId('settings').click();
    for (let i = 0; i < DEV_MENU_TAPS; i++) await page.getByTestId('version').click();
    await page.waitForTimeout(ENTRANCE_MS);
    record('phone build: no developer menu', (await page.getByTestId('dev-menu').count()) === 0);
    await page.getByTestId('back').click();
    await page.getByTestId('shop').click();
    await page.getByTestId('shop-closed').waitFor({ timeout: UI_TIMEOUT_MS });
    record(
      'phone build: nothing for sale before real billing',
      // The energy refill is paid in coins earned by playing, not money.
      (await page.locator('[data-testid^=buy-]:not([data-testid=buy-energy])').count()) === 0,
    );
    await shot(page, 'phone', 'shop-closed');
    await page.context().close();
  } finally {
    await server.close();
    rmSync(PHONE_DIR, { recursive: true, force: true });
  }
}

const levelsUpTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

/**
 * Special tiles in the browser: each opens with its card, gold pays on the win, a seal turns
 * a tap away, and a crack that runs out ends the level until a rescue mends it.
 */
async function specialTilesRun(browser: Browser, url: string): Promise<void> {
  const device = PRIMARY.name;
  const page = await openPage(browser, PRIMARY.options);

  // Gold: four gilded tiles on the first board that has them, each paying on the win.
  const goldLevel = MARK_INTRO_LEVEL.gold;
  await seedSave(page, url, (save) => ({
    ...save,
    completedLevels: levelsUpTo(goldLevel - 1),
    seenTips: ['mark.gold'],
  }));
  const coinsBefore = (await readSave(page)).coins;
  await page.getByTestId('play').click();
  await waitForLevel(page, goldLevel);
  const golden = (await gameState(page)).stacks.flat().filter((tile) => tile.gold).length;
  await shot(page, device, 'gold-board');
  await playMoves(page, solution(goldLevel, 'classic'));
  await page.getByTestId('win-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
  const definition = readLevels().find((level) => level.number === goldLevel)!;
  const paid = (await readSave(page)).coins - coinsBefore;
  const goldLine = (await page.getByTestId('win-gold').innerText()).trim();
  record(
    `L${goldLevel}: gold tiles pay ${GOLD_TILE_COINS} coins each on the win`,
    golden > 0 &&
      paid === LEVEL_REWARD_COINS[definition.difficulty] + golden * GOLD_TILE_COINS &&
      goldLine.includes(String(golden)),
    `${golden} gold, +${paid}, "${goldLine}"`,
  );
  await shot(page, device, 'gold-win', true);

  // Seal: the card comes first, then a sealed top tile refuses the tap and says why.
  const sealLevel = MARK_INTRO_LEVEL.seal;
  await seedSave(page, url, (save) => ({
    ...save,
    completedLevels: levelsUpTo(sealLevel - 1),
  }));
  await page.getByTestId('play').click();
  await page.getByTestId('tip-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
  await page.waitForTimeout(ENTRANCE_MS);
  await shot(page, device, 'tip-seal', true);
  await layoutCheck(page, 'tip card');
  await waitForLevel(page, sealLevel);
  record('the card is remembered once read', (await readSave(page)).seenTips.includes('mark.seal'));
  const before = await gameState(page);
  const sealed = before.stacks.findIndex((stack) => (stack.at(-1)?.seal ?? 0) > 0);
  if (sealed >= 0) await tapStack(page, sealed);
  await page.waitForTimeout(200);
  record(
    'a sealed tile cannot be taken, and the banner says what opens it',
    sealed >= 0 &&
      (await gameState(page)).moves === before.moves &&
      (await page.getByTestId('hint').isVisible()),
  );
  await shot(page, device, 'seal-board');
  await playMoves(page, solution(sealLevel, 'classic'));
  await page.getByTestId('win-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
  record(`L${sealLevel}: won once the seal opened`, (await gameState(page)).status === 'won');

  // Crack: leave the cracked tile alone until its count runs out, then mend it.
  const crackLevel = MARK_INTRO_LEVEL.crack;
  await seedSave(page, url, (save) => ({
    ...save,
    completedLevels: levelsUpTo(crackLevel - 1),
    seenTips: ['mark.crack'],
  }));
  await page.getByTestId('play').click();
  await waitForLevel(page, crackLevel);
  const moves = crackingMoves(crackLevel);
  if (!moves) {
    record(`L${crackLevel}: found a line that lets the crack run out`, false);
  } else {
    await playMoves(page, moves.slice(0, -2));
    await waitSettled(page);
    await shot(page, device, 'crack-urgent', true);
    await playMoves(page, moves.slice(-2));
    await page.getByTestId('fail-dialog').waitFor({ timeout: UI_TIMEOUT_MS });
    const lost = await gameState(page);
    record('a crack that runs out ends the level', lost.lossReason === 'cracked');
    await page.waitForTimeout(ENTRANCE_MS);
    await shot(page, device, 'fail-cracked', true);
    await layoutCheck(page, 'fail cracked');
    await page.getByTestId('fail-ad').click();
    await page.getByTestId('fake-ad').waitFor({ state: 'detached', timeout: UI_TIMEOUT_MS });
    await waitSettled(page);
    const mended = await gameState(page);
    const left = Math.min(...mended.stacks.flat().map((tile) => crackLeft(mended, tile)));
    record(
      'a rescue mends the crack and play goes on',
      mended.status === 'playing' && left === CRACK_REPAIR_TAPS,
      `${left} taps left`,
    );
  }
  await page.context().close();
}

async function main(): Promise<void> {
  if (!existsSync('dist/index.html')) throw new Error('run npm run build first');
  rmSync(OUT_DIR, { recursive: true, force: true });
  record(
    'web build: content security policy in the page',
    readFileSync('dist/index.html', 'utf8').includes('http-equiv="Content-Security-Policy"'),
  );
  const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'warn' });
  const url = `http://localhost:${PORT}/`;
  const browser = await chromium.launch();
  try {
    // E2E_ONLY=loseThenWin,energyRun runs just those scenarios while debugging one.
    const only = process.env.E2E_ONLY?.split(',');
    const run = async (name: string, scenario: () => Promise<void>): Promise<void> => {
      if (!only || only.includes(name)) await scenario();
    };
    await run('deviceRun', async () => {
      for (const device of DEVICES) await deviceRun(browser, url, device);
    });
    await run('loseThenWin', () => loseThenWin(browser, url));
    await run('orderedRevealRun', () => orderedRevealRun(browser, url));
    await run('offlineRun', () => offlineRun(browser, url));
    await run('monetisationRun', () => monetisationRun(browser, url));
    await run('dailyRun', () => dailyRun(browser, url));
    await run('energyRun', () => energyRun(browser, url));
    await run('pauseRun', () => pauseRun(browser, url));
    await run('worldRun', () => worldRun(browser, url));
    await run('localeSweep', () => localeSweep(browser, url));
    await run('slideOffRun', () => slideOffRun(browser, url));
    await run('goalsRun', () => goalsRun(browser, url));
    await run('specialTilesRun', () => specialTilesRun(browser, url));
    await run('phoneBuildRun', () => phoneBuildRun(browser));
  } catch (error) {
    record(
      'scenario finished',
      false,
      error instanceof Error ? error.message.split('\n')[0] : String(error),
    );
  } finally {
    await browser.close();
    await server.close();
  }
  const failed = outcomes.filter((o) => !o.ok);
  console.log(
    `\n${outcomes.length - failed.length}/${outcomes.length} checks passed; screenshots in ${OUT_DIR}`,
  );
  if (failed.length > 0) process.exit(1);
}

await main();
