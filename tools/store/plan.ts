import type { Page } from 'playwright';
import { playAll, playPart, startLevel, type SceneSetup } from './play';

/** What the store pictures show: devices, languages, game scenes and their captions. */

export const RAW_DIR = 'artifacts/store/raw';
export const OUT_DIR = 'artifacts/store/out';

export interface CaptureDevice {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  /** The device's own safe area in points: status bar and Dynamic Island above, home bar below. */
  readonly safeTop: number;
  readonly safeBottom: number;
  /** Whether the screen has a Dynamic Island to draw in the frame. */
  readonly island: boolean;
}

/** The screen sizes App Store Connect asks for, in points and pixel density. */
export const CAPTURE_DEVICES: readonly CaptureDevice[] = [
  // iPhone 6.1" / 6.3": 1206 x 2622
  {
    id: 'iphone-6.3',
    width: 402,
    height: 874,
    scale: 3,
    safeTop: 62,
    safeBottom: 34,
    island: true,
  },
  // iPhone 6.9": 1320 x 2868
  {
    id: 'iphone-6.9',
    width: 440,
    height: 956,
    scale: 3,
    safeTop: 62,
    safeBottom: 34,
    island: true,
  },
  // iPad 13": 2064 x 2752
  {
    id: 'ipad-13',
    width: 1032,
    height: 1376,
    scale: 2,
    safeTop: 24,
    safeBottom: 20,
    island: false,
  },
];

export interface StoreLang {
  readonly code: 'en' | 'tr';
  readonly locale: string;
}

export const STORE_LANGS: readonly StoreLang[] = [
  { code: 'en', locale: 'en-US' },
  { code: 'tr', locale: 'tr-TR' },
];

export interface Caption {
  readonly title: string;
  /** The words of the title drawn in gold. */
  readonly accent: string;
  readonly line: string;
}

export interface Scene {
  readonly id: string;
  readonly setup: SceneSetup;
  readonly act: (page: Page) => Promise<void>;
  readonly caption: Readonly<Record<StoreLang['code'], Caption>>;
}

const still = async (page: Page): Promise<void> => {
  await page.waitForTimeout(900);
};

const open =
  (testId: string) =>
  async (page: Page): Promise<void> => {
    await page.getByTestId(testId).click();
    await page.waitForTimeout(1100);
  };

/** In the order they appear on the product page. */
export const SCENES: readonly Scene[] = [
  {
    id: 'play',
    setup: { done: 104 },
    act: async (page) => {
      await startLevel(page);
      await playPart(page, 105, 0.7);
    },
    caption: {
      en: {
        title: 'Match three, paint the mosaic',
        accent: 'paint the mosaic',
        line: 'A calm, clever tile puzzle',
      },
      tr: {
        title: 'Üçünü eşle, mozaiği boya',
        accent: 'mozaiği boya',
        line: 'Sakin ama zekice bir taş bulmacası',
      },
    },
  },
  {
    id: 'home',
    setup: { done: 420, homeCity: 'ottoman' },
    act: still,
    caption: {
      en: {
        title: 'Rebuild 18 legendary cities',
        accent: '18 legendary cities',
        line: 'From Troy to Kyoto, piece by piece',
      },
      tr: {
        title: '18 efsanevi şehri yeniden kur',
        accent: '18 efsanevi şehri',
        line: "Truva'dan Kyoto'ya, parça parça",
      },
    },
  },
  {
    id: 'cities',
    setup: { done: 420 },
    act: open('cities'),
    caption: {
      en: {
        title: 'Travel across 14 countries',
        accent: '14 countries',
        line: 'Every city with its own music and skyline',
      },
      tr: {
        title: '14 ülkeyi dolaş',
        accent: '14 ülkeyi',
        line: 'Her şehrin kendi müziği, kendi manzarası',
      },
    },
  },
  {
    id: 'special',
    setup: { done: 161 },
    act: async (page) => {
      await startLevel(page);
      await playPart(page, 162, 0.05);
    },
    caption: {
      en: {
        title: 'New twists in every city',
        accent: 'New twists',
        line: 'Gold, sealed, cracked and mystery tiles',
      },
      tr: {
        title: 'Her şehirde yeni sürprizler',
        accent: 'yeni sürprizler',
        line: 'Altın, mühürlü, çatlak ve gizemli taşlar',
      },
    },
  },
  {
    id: 'silhouette',
    setup: { done: 394 },
    act: async (page) => {
      await startLevel(page);
      await playPart(page, 395, 0.9);
    },
    caption: {
      en: {
        title: 'Mosaics that draw landmarks',
        accent: 'landmarks',
        line: '432 levels, every one solvable',
      },
      tr: {
        title: 'Simge yapıları çizen mozaikler',
        accent: 'Simge yapıları',
        line: 'Her biri çözülebilir 432 seviye',
      },
    },
  },
  {
    id: 'win',
    setup: { done: 104 },
    act: async (page) => {
      await startLevel(page);
      await playAll(page, 105);
    },
    caption: {
      en: {
        title: 'Earn stars, top the guild',
        accent: 'top the guild',
        line: 'Scores, streaks and daily gifts',
      },
      tr: {
        title: 'Yıldız topla, loncada zirveye çık',
        accent: 'zirveye çık',
        line: 'Puanlar, seriler ve günlük hediyeler',
      },
    },
  },
  {
    id: 'album',
    setup: { done: 420 },
    act: async (page) => {
      await open('album')(page);
      // The second row of museum pieces, so a treasure sits in the middle of the screen.
      await page.locator('.album-item.museum').nth(1).scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
    },
    caption: {
      en: {
        title: 'Every mosaic in your album',
        accent: 'your album',
        line: 'A museum treasure crowns every city',
      },
      tr: {
        title: 'Her mozaik albümünde',
        accent: 'albümünde',
        line: 'Her şehrin sonunda bir müze hazinesi',
      },
    },
  },
  {
    id: 'night',
    setup: { done: 420, homeCity: 'kyoto', sky: 'dusk' },
    act: still,
    caption: {
      en: {
        title: 'Play anywhere, day or night',
        accent: 'day or night',
        line: 'No Wi-Fi needed, in 13 languages',
      },
      tr: {
        title: 'Gece gündüz, her yerde oyna',
        accent: 'her yerde',
        line: 'İnternet gerekmez, 13 dilde',
      },
    },
  },
];
