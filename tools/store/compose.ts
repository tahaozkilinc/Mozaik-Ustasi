import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser } from 'playwright';
import { tileSvg, type TileKind } from '../iconArt';
import {
  CAPTURE_DEVICES,
  OUT_DIR,
  RAW_DIR,
  SCENES,
  STORE_LANGS,
  type Caption,
  type CaptureDevice,
  type StoreLang,
} from './plan';

/*
 * Lays the captured game screens out as App Store art: captioned screenshots for each
 * device and language, and the wide header and search-result pictures. Every picture is
 * HTML drawn at its exact pixel size, so text and shapes stay sharp at 5244 pixels.
 */

const TMP_DIR = 'artifacts/store/tmp';
const FONT_DIR = resolve('node_modules/@fontsource/el-messiri/files');
const ICON = resolve('assets/icon-only.png');

const url = (path: string): string => pathToFileURL(resolve(path)).href;

const FONTS = [500, 700]
  .flatMap((weight) =>
    ['latin', 'latin-ext'].map(
      (subset) => `@font-face { font-family: 'El Messiri'; font-weight: ${weight};
        src: url('${pathToFileURL(join(FONT_DIR, `el-messiri-${subset}-${weight}-normal.woff2`)).href}') format('woff2');
        ${subset === 'latin' ? 'unicode-range: U+0000-00FF, U+2000-206F;' : 'unicode-range: U+0100-024F, U+1E00-1EFF;'} }`,
    ),
  )
  .join('\n');

/** An eight-pointed Iznik star lattice, faint over every background. */
const PATTERN = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><g fill="none" stroke="#fff" stroke-width="1.4"><path d="M32 14 L37 27 L50 32 L37 37 L32 50 L27 37 L14 32 L27 27 Z"/><rect x="22" y="22" width="20" height="20" transform="rotate(45 32 32)"/><circle cx="0" cy="0" r="6"/><circle cx="64" cy="0" r="6"/><circle cx="0" cy="64" r="6"/><circle cx="64" cy="64" r="6"/></g></svg>',
)}")`;

interface Theme {
  readonly top: string;
  readonly bottom: string;
  readonly glow: string;
  readonly tiles: readonly TileKind[];
}

/** One colour per screenshot, so the row reads like a strip of glazed tiles. */
const THEMES: Readonly<Record<string, Theme>> = {
  play: {
    top: '#3361d6',
    bottom: '#14215a',
    glow: '#7aa2ff',
    tiles: ['saffron', 'coral', 'turquoise'],
  },
  home: {
    top: '#21a8a2',
    bottom: '#0c4656',
    glow: '#8ff0e6',
    tiles: ['cobalt', 'saffron', 'coral'],
  },
  special: {
    top: '#8c4280',
    bottom: '#341538',
    glow: '#f2a6e6',
    tiles: ['saffron', 'turquoise', 'cobalt'],
  },
  silhouette: {
    top: '#d95a3f',
    bottom: '#5e1a12',
    glow: '#ffc2a8',
    tiles: ['cobalt', 'turquoise', 'saffron'],
  },
  cities: {
    top: '#3f9058',
    bottom: '#123522',
    glow: '#b9f2c6',
    tiles: ['coral', 'saffron', 'cobalt'],
  },
  win: {
    top: '#e6a43c',
    bottom: '#7d400d',
    glow: '#ffe6a8',
    tiles: ['cobalt', 'coral', 'turquoise'],
  },
  night: {
    top: '#2e3478',
    bottom: '#0b0e2c',
    glow: '#ffb46b',
    tiles: ['coral', 'saffron', 'aubergine'],
  },
  album: {
    top: '#2a56c4',
    bottom: '#111a4a',
    glow: '#ffd27a',
    tiles: ['green', 'coral', 'saffron'],
  },
};

const sparkle = (size: number, color: string): string =>
  `<svg width="${size}" height="${size}" viewBox="-10 -10 20 20"><path d="M0 -10 Q1.6 -1.6 10 0 Q1.6 1.6 0 10 Q-1.6 1.6 -10 0 Q-1.6 -1.6 0 -10 Z" fill="${color}"/></svg>`;

function titleHtml(caption: Caption): string {
  const at = caption.title.indexOf(caption.accent);
  if (at < 0) return caption.title;
  return `${caption.title.slice(0, at)}<em>${caption.accent}</em>${caption.title.slice(at + caption.accent.length)}`;
}

const BASE_CSS = `
${FONTS}
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 100%; height: 100%; overflow: hidden; background: #111833; }
#stage { position: relative; overflow: hidden; transform-origin: 0 0; font-family: 'El Messiri', serif; color: #fffdf7; }
.bg { position: absolute; inset: 0; }
.pattern { position: absolute; inset: 0; background-image: ${PATTERN}; opacity: 0.07; }
em { font-style: normal; color: #f7c95e; }
.deco { position: absolute; filter: drop-shadow(0 10px 14px rgba(6, 10, 30, 0.35)); }
`;

interface Layout {
  /** Design width in CSS pixels; the page is scaled to the exact output size. */
  readonly design: number;
  readonly captionHeight: number;
  readonly brandHeight: number;
  readonly bottomGap: number;
  readonly bezel: number;
  readonly radius: number;
  readonly title: number;
  readonly line: number;
  readonly tile: number;
}

const PHONE: Layout = {
  design: 402,
  captionHeight: 188,
  brandHeight: 56,
  bottomGap: 26,
  bezel: 8,
  radius: 46,
  title: 33,
  line: 16.5,
  tile: 54,
};
const TABLET: Layout = {
  design: 1032,
  captionHeight: 290,
  brandHeight: 104,
  bottomGap: 56,
  bezel: 16,
  radius: 46,
  title: 66,
  line: 30,
  tile: 112,
};

function screenshotHtml(
  device: CaptureDevice,
  output: { width: number; height: number },
  sceneId: string,
  caption: Caption,
  brand: boolean,
  raw: string,
): string {
  const layout = device.id.startsWith('ipad') ? TABLET : PHONE;
  const theme = THEMES[sceneId]!;
  const k = output.width / layout.design;
  const height = output.height / k;
  const top = layout.captionHeight + (brand ? layout.brandHeight : 0);
  const outerH = height - top - layout.bottomGap;
  const innerH = outerH - layout.bezel * 2;
  const innerW = (innerH * device.width) / device.height;
  const outerW = innerW + layout.bezel * 2;
  const left = (layout.design - outerW) / 2;
  const t = layout.tile;
  const [a, b, c] = theme.tiles;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${BASE_CSS}
#stage { width: ${layout.design}px; height: ${height}px; transform: scale(${k}); }
.bg { background: radial-gradient(circle at 50% ${((top + outerH * 0.4) / height) * 100}%, ${theme.glow}55 0, transparent 46%), linear-gradient(165deg, ${theme.top}, ${theme.bottom}); }
.caption { position: absolute; top: 0; height: ${top - layout.title * 0.2}px; left: ${layout.design * 0.06}px; right: ${layout.design * 0.06}px; display: flex; flex-direction: column; justify-content: center; text-align: center; }
.brand { display: flex; align-items: center; justify-content: center; gap: ${layout.title * 0.3}px; margin-bottom: ${layout.title * 0.4}px; font-weight: 700; font-size: ${layout.title * 0.7}px; letter-spacing: 0.02em; text-shadow: 0 2px 10px rgba(5, 10, 30, 0.25); }
.brand img { width: ${layout.title * 1.25}px; height: ${layout.title * 1.25}px; border-radius: 22.5%; box-shadow: 0 4px 12px rgba(0,0,0,0.3); }
h1 { font-weight: 700; font-size: ${layout.title}px; line-height: 1.12; text-wrap: balance; text-shadow: 0 2px 10px rgba(5, 10, 30, 0.25); }
p { margin-top: ${layout.title * 0.28}px; font-weight: 500; font-size: ${layout.line}px; color: rgba(255, 253, 247, 0.86); }
.device { position: absolute; left: ${left}px; top: ${top}px; width: ${outerW}px; height: ${outerH}px; padding: ${layout.bezel}px; border-radius: ${layout.radius}px; background: linear-gradient(160deg, #2b3350, #0a0f22 40%); box-shadow: 0 ${layout.tile * 0.5}px ${layout.tile}px rgba(4, 8, 26, 0.55), inset 0 0 0 1.5px rgba(255, 255, 255, 0.16); }
.device img { display: block; width: 100%; height: 100%; border-radius: ${layout.radius - layout.bezel}px; }
</style></head><body>
<div id="stage">
  <div class="bg"></div><div class="pattern"></div>
  <div class="device"><img src="${url(raw)}"></div>
  <div class="deco" style="left:${left - t * 0.72}px; top:${top + outerH * 0.18}px; transform: rotate(-14deg)">${tileSvg(a!, t)}</div>
  <div class="deco" style="left:${left + outerW - t * 0.3}px; top:${top + outerH * 0.52}px; transform: rotate(12deg)">${tileSvg(b!, t * 0.86)}</div>
  <div class="deco" style="left:${left - t * 0.5}px; top:${top + outerH * 0.8}px; transform: rotate(8deg)">${tileSvg(c!, t * 0.7)}</div>
  <div class="deco" style="left:${left + outerW - t * 0.3}px; top:${top - t * 0.3}px">${sparkle(t * 0.46, '#fff6dc')}</div>
  <div class="deco" style="left:${left - t * 0.86}px; top:${top + outerH * 0.62}px">${sparkle(t * 0.26, '#f7c95e')}</div>
  <div class="caption">
    ${brand ? `<div class="brand"><img src="${url(ICON)}"><span>Mozaik <em>Master</em></span></div>` : ''}
    <h1>${titleHtml(caption)}</h1>
    <p>${caption.line}</p>
  </div>
</div></body></html>`;
}

interface WideCopy {
  readonly tagline: string;
  readonly facts: readonly string[];
}

const WIDE_COPY: Readonly<Record<StoreLang['code'], WideCopy>> = {
  en: {
    tagline: 'Match three. Paint the mosaic.<br>Rebuild the great cities of the world.',
    facts: ['432 levels', '18 cities', '13 languages'],
  },
  tr: {
    tagline: 'Üçünü eşle, mozaiği boya.<br>Dünyanın büyük şehirlerini yeniden kur.',
    facts: ['432 seviye', '18 şehir', '13 dil'],
  },
};

/** The wide header and search-result art: the name on the left, real screens on the right. */
function wideHtml(output: { width: number; height: number }, copy: WideCopy, lang: string): string {
  const design = 1920;
  const k = output.width / design;
  const height = output.height / k;
  const phoneH = Math.min(height * 0.8, 880);
  const phoneW = (phoneH * 402) / 874;
  const shot = (scene: string): string => url(join(RAW_DIR, 'iphone-6.3', lang, `${scene}.png`));
  const centre = 1390;
  const phone = (scene: string, dx: number, scale: number, angle: number, z: number): string => {
    const h = phoneH * scale;
    const w = phoneW * scale;
    return `<div class="phone" style="left:${centre + dx - w / 2}px; top:${(height - h) / 2 + Math.abs(angle) * 3}px; width:${w}px; height:${h}px; transform: rotate(${angle}deg); z-index:${z}"><img src="${shot(scene)}"></div>`;
  };
  const phones = [
    phone('home', -phoneW * 0.7, 0.86, -8, 1),
    phone('night', phoneW * 0.7, 0.86, 8, 1),
    phone('play', 0, 1, 0, 2),
  ];
  const tile = (kind: TileKind, x: number, y: number, size: number, angle: number): string =>
    `<div class="deco" style="left:${x}px; top:${y * height}px; transform: rotate(${angle}deg)">${tileSvg(kind, size)}</div>`;
  const tiles = [
    tile('saffron', 1700, 0.08, 96, 14),
    tile('coral', 900, 0.7, 110, -12),
    tile('turquoise', 1760, 0.66, 84, -8),
    tile('aubergine', 980, 0.1, 70, 10),
  ];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${BASE_CSS}
#stage { width: ${design}px; height: ${height}px; transform: scale(${k}); }
.bg { background: radial-gradient(ellipse at 70% 50%, #ffd27a44 0, transparent 42%), radial-gradient(ellipse at 12% 0%, #4f7ee655 0, transparent 50%), linear-gradient(160deg, #2f5bd0, #16245a 55%, #0d1433); }
.pattern { opacity: 0.08; }
.phone { position: absolute; padding: ${phoneH * 0.012}px; border-radius: ${phoneH * 0.06}px; background: linear-gradient(160deg, #2b3350, #0a0f22 40%); box-shadow: 0 ${phoneH * 0.05}px ${phoneH * 0.1}px rgba(4, 8, 26, 0.6), inset 0 0 0 2px rgba(255, 255, 255, 0.16); }
.phone img { display: block; width: 100%; height: 100%; border-radius: ${phoneH * 0.05}px; }
.copy { position: absolute; left: 150px; top: 0; bottom: 0; width: 760px; display: flex; flex-direction: column; justify-content: center; }
.copy img { width: 150px; height: 150px; border-radius: 22.5%; box-shadow: 0 14px 30px rgba(0, 0, 0, 0.35); }
.copy h1 { margin-top: 34px; font-weight: 700; font-size: 104px; line-height: 1; letter-spacing: 0.01em; text-shadow: 0 4px 18px rgba(5, 10, 30, 0.35); }
.copy h1 em { color: #f7c95e; }
.copy p { margin-top: 26px; font-weight: 500; font-size: 36px; line-height: 1.35; color: rgba(255, 253, 247, 0.9); }
.facts { display: flex; gap: 14px; margin-top: 38px; }
.facts span { padding: 10px 24px 8px; border-radius: 999px; font-weight: 700; font-size: 26px; color: #111833; background: linear-gradient(180deg, #ffe2a6, #f2b94b); box-shadow: 0 6px 14px rgba(0, 0, 0, 0.25); }
</style></head><body>
<div id="stage">
  <div class="bg"></div><div class="pattern"></div>
  ${tiles.join('')}
  ${phones.join('')}
  <div class="copy"><img src="${url(ICON)}"><h1>Mozaik <em>Master</em></h1><p>${copy.tagline}</p><div class="facts">${copy.facts.map((f) => `<span>${f}</span>`).join('')}</div></div>
</div></body></html>`;
}

async function render(
  browser: Browser,
  html: string,
  size: { width: number; height: number },
  path: string,
): Promise<void> {
  mkdirSync(TMP_DIR, { recursive: true });
  const file = join(TMP_DIR, 'page.html');
  writeFileSync(file, html);
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
  try {
    await page.goto(url(file));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState('networkidle');
    mkdirSync(join(path, '..'), { recursive: true });
    await page.screenshot(
      path.endsWith('.jpg') ? { path, type: 'jpeg', quality: 92 } : { path, type: 'png' },
    );
    console.log(path);
  } finally {
    await page.close();
  }
}

const SCREEN_SIZES: Readonly<Record<string, { width: number; height: number }>> = {
  'iphone-6.3': { width: 1206, height: 2622 },
  'iphone-6.9': { width: 1320, height: 2868 },
  'ipad-13': { width: 2064, height: 2752 },
};

const HEADER_SIZES = [
  { width: 5244, height: 2950 },
  { width: 3840, height: 1646 },
];
const SEARCH_SIZES = [
  { width: 5244, height: 2950 },
  { width: 3840, height: 2560 },
  { width: 1920, height: 1280 },
];

const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const want = (label: string): boolean => !only || only.test(label);
const browser = await chromium.launch();
try {
  mkdirSync(join(OUT_DIR, 'icon'), { recursive: true });
  copyFileSync(ICON, join(OUT_DIR, 'icon', 'AppIcon-1024.png'));
  for (const lang of STORE_LANGS) {
    for (const device of CAPTURE_DEVICES) {
      const size = SCREEN_SIZES[device.id]!;
      for (const [index, scene] of SCENES.entries()) {
        const name = `${String(index + 1).padStart(2, '0')}-${scene.id}`;
        const label = `screenshots/${lang.code}/${device.id}/${name}`;
        if (!want(label)) continue;
        const raw = join(RAW_DIR, device.id, lang.code, `${scene.id}.png`);
        const html = screenshotHtml(
          device,
          size,
          scene.id,
          scene.caption[lang.code],
          // The name sits on every screenshot, so each one stands alone in search results.
          true,
          raw,
        );
        await render(browser, html, size, join(OUT_DIR, `${label}.png`));
      }
    }
    for (const [kind, sizes] of [
      ['header', HEADER_SIZES],
      ['search', SEARCH_SIZES],
    ] as const) {
      for (const size of sizes) {
        const label = `${kind}/${lang.code}/${kind}-${size.width}x${size.height}`;
        if (want(label)) {
          await render(
            browser,
            wideHtml(size, WIDE_COPY[lang.code], lang.code),
            size,
            join(OUT_DIR, `${label}.jpg`),
          );
        }
      }
    }
  }
} finally {
  await browser.close();
}
