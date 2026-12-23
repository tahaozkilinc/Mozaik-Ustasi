import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import type { PreviewServer } from 'vite';
import { build, preview } from 'vite';
import { createDefaultSave, type SaveData } from '../../src/core/save';
import { TIP_IDS } from '../../src/core/tips';
import { dateKey } from '../../src/core/daily';
import { CAPTURE_DEVICES, RAW_DIR, SCENES, STORE_LANGS, type CaptureDevice } from './plan';
import { ENTRANCE_MS, type SceneSetup } from './play';

/*
 * Photographs the real game for the store pages. It builds the web version without ads
 * (the App Store app has none either), plays real levels with the solver's moves and
 * saves full-resolution screens per device and language, ready for compose.ts.
 */

const WEB_DIR = 'artifacts/store/web';
const PORT = 4791;

async function openGame(
  browser: Browser,
  device: CaptureDevice,
  lang: string,
  setup: SceneSetup,
): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: device.width, height: device.height },
    deviceScaleFactor: device.scale,
    hasTouch: true,
    isMobile: true,
    locale: lang,
    serviceWorkers: 'block',
  });
  // tsx keeps function names through an __name helper that page-side code does not have.
  await context.addInitScript({ content: 'globalThis.__name = (fn) => fn;' });
  await context.addInitScript(() => localStorage.setItem('mozaik.testHooks', '1'));
  // A browser has no notch, so lend the page the device's safe area: the game then keeps its
  // buttons clear of the status bar and home bar just as it does on the phone.
  await context.addInitScript(
    ([top, bottom]: [number, number]) => {
      const css = `:root { --safe-top: calc(${top}px / var(--stage-scale)) !important; --safe-bottom: calc(${bottom}px / var(--stage-scale)) !important; }`;
      const add = (): void => {
        const style = document.createElement('style');
        style.textContent = css;
        (document.head ?? document.documentElement).appendChild(style);
      };
      if (document.documentElement) add();
      else
        new MutationObserver((_, observer) => {
          if (!document.documentElement) return;
          observer.disconnect();
          add();
        }).observe(document, { childList: true });
    },
    [device.safeTop, device.safeBottom] as [number, number],
  );
  const save: SaveData = {
    ...createDefaultSave(),
    completedLevels: Array.from({ length: setup.done }, (_, i) => i + 1),
    coins: 1250,
    giftDay: 0,
    giftDate: dateKey(new Date()),
    seenTips: [...TIP_IDS],
    remindersAsked: true,
    homeCity: setup.homeCity ?? null,
    winStreak: 2,
  };
  await context.addInitScript((data: string) => {
    if (!sessionStorage.getItem('store-seeded')) {
      localStorage.setItem('mozaik.save', data);
      sessionStorage.setItem('store-seeded', '1');
    }
  }, JSON.stringify(save));
  const page = await context.newPage();
  page.on('pageerror', (error) => console.error(`page error: ${error.message}`));
  await page.goto(`http://localhost:${PORT}/?sky=${setup.sky ?? 'day'}`);
  await page.getByTestId('play').waitFor();
  await page.waitForTimeout(ENTRANCE_MS);
  return page;
}

async function serve(): Promise<PreviewServer> {
  // The App Store app is built without ads, so the store pictures show none either.
  process.env.VITE_ADS_OFF = '1';
  await build({ build: { outDir: WEB_DIR, emptyOutDir: true }, logLevel: 'warn' });
  return preview({
    build: { outDir: WEB_DIR },
    preview: { port: PORT, strictPort: true },
    logLevel: 'warn',
  });
}

const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const server = await serve();
const browser = await chromium.launch();
try {
  for (const device of CAPTURE_DEVICES) {
    for (const lang of STORE_LANGS) {
      const dir = join(RAW_DIR, device.id, lang.code);
      mkdirSync(dir, { recursive: true });
      for (const scene of SCENES) {
        const label = `${device.id}/${lang.code}/${scene.id}`;
        if (only && !only.test(label)) continue;
        const page = await openGame(browser, device, lang.locale, scene.setup);
        try {
          await scene.act(page);
          await page.screenshot({ path: join(dir, `${scene.id}.png`) });
          console.log(label);
        } finally {
          await page.context().close();
        }
      }
    }
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
