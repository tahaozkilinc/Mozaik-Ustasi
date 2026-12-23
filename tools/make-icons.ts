import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { iconSvg } from './iconArt';

/*
 * Rasterises the vector app icon: the PNGs the web manifest lists, and the sources that
 * `@capacitor/assets` turns into Android launcher icons and splash screens.
 */
const ICON_DIR = new URL('../public/icons/', import.meta.url);
const ASSET_DIR = new URL('../assets/', import.meta.url);
const NAVY = '#1c2541';
const CREAM = '#f3e8d2';

/** Rounded, for places that show the file as it is (the web page, the splash screen). */
const svg = iconSvg('full', { rounded: true });
writeFileSync(new URL('icon.svg', ICON_DIR), `${svg}\n`);
/** Full bleed: the App Store and launchers round the corners themselves. */
const square = iconSvg('full');
/**
 * The artwork alone, on transparency: the adaptive icon's foreground. The wider viewBox
 * keeps the mosaic and the name inside the circle every Android launcher shows, whatever
 * shape it cuts the icon to.
 */
const tileOnly = iconSvg('foreground').replace(
  'viewBox="0 0 1024 1024"',
  'viewBox="-492 -468 2000 2000"',
);
const backgroundLayer = iconSvg('background');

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
  {
    file: new URL('icon-background.png', ASSET_DIR),
    size: 1024,
    body: sized(backgroundLayer, 1024),
    background: NAVY,
  },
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
