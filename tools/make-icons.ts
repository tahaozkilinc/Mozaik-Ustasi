import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

// Rasterises the vector app icon for platforms that still want PNGs.
const SIZES = [192, 512];
const ICON_DIR = new URL('../public/icons/', import.meta.url);

const svg = readFileSync(new URL('icon.svg', ICON_DIR), 'utf8');
const browser = await chromium.launch();
try {
  for (const size of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
    );
    await page.screenshot({
      path: new URL(`icon-${size}.png`, ICON_DIR).pathname,
      omitBackground: true,
    });
    await page.close();
    console.log(`icon-${size}.png`);
  }
} finally {
  await browser.close();
}
