import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

/*
 * Rasterises the vector app icon: the PNGs the web manifest lists, and the sources that
 * `@capacitor/assets` turns into Android launcher icons and splash screens.
 */
const ICON_DIR = new URL('../public/icons/', import.meta.url);
const ASSET_DIR = new URL('../assets/', import.meta.url);
const NAVY = '#1c2541';
const CREAM = '#f3e8d2';

const svg = readFileSync(new URL('icon.svg', ICON_DIR), 'utf8');
/** The tile alone, on transparency: the adaptive icon's foreground. */
const tileOnly = svg
  .replace(/<rect width="512" height="512" rx="112" fill="#1c2541"\/>/, '')
  // The tile fills 56% of the layer, inside Android's safe zone for adaptive icons.
  .replace('viewBox="0 0 512 512"', 'viewBox="-29.7 -29.7 571.4 571.4"');
/** Full bleed: launchers round the corners themselves. */
const square = svg.replace('rx="112" fill="#1c2541"', 'rx="0" fill="#1c2541"');

interface Raster {
  readonly file: URL;
  readonly size: number;
  readonly body: string;
  readonly background?: string;
}

const sized = (source: string, size: number): string =>
  source.replace('<svg ', `<svg width="${size}" height="${size}" `);

const rasters: Raster[] = [
  ...[192, 512].map((size) => ({
    file: new URL(`icon-${size}.png`, ICON_DIR),
    size,
    body: sized(svg, size),
  })),
  { file: new URL('icon-only.png', ASSET_DIR), size: 1024, body: sized(square, 1024) },
  { file: new URL('icon-foreground.png', ASSET_DIR), size: 1024, body: sized(tileOnly, 1024) },
  { file: new URL('icon-background.png', ASSET_DIR), size: 1024, body: '', background: NAVY },
  {
    file: new URL('splash.png', ASSET_DIR),
    size: 2732,
    background: CREAM,
    body: `<div style="display:grid;place-items:center;height:100%">${sized(svg, 640)}</div>`,
  },
  {
    file: new URL('splash-dark.png', ASSET_DIR),
    size: 2732,
    background: NAVY,
    body: `<div style="display:grid;place-items:center;height:100%">${sized(svg, 640)}</div>`,
  },
];

mkdirSync(ASSET_DIR, { recursive: true });
const browser = await chromium.launch();
try {
  for (const raster of rasters) {
    const page = await browser.newPage({ viewport: { width: raster.size, height: raster.size } });
    await page.setContent(
      `<html><body style="margin:0;height:100vh;background:${raster.background ?? 'transparent'}">${raster.body}</body></html>`,
    );
    await page.screenshot({ path: raster.file.pathname, omitBackground: !raster.background });
    await page.close();
    console.log(raster.file.pathname.split('/').slice(-2).join('/'));
  }
} finally {
  await browser.close();
}
