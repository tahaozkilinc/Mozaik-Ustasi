import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser } from 'playwright';
import sharp from 'sharp';
import { iconSvg, tileSvg, type TileKind } from '../iconArt';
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
/** The icon without its name, for places that print the name beside it. */
const MARK = `data:image/svg+xml;base64,${Buffer.from(iconSvg('full', { label: false })).toString('base64')}`;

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

/** Whether the top and bottom of a captured screen are dark, so the bars over them turn white. */
interface Tones {
  readonly top: boolean;
  readonly bottom: boolean;
}

const tones = new Map<string, Tones>();

async function measureTones(raw: string, device: CaptureDevice): Promise<Tones> {
  const image = sharp(raw);
  const { width = 1, height = 1 } = await image.metadata();
  const dark = async (top: number, band: number): Promise<boolean> => {
    const { channels } = await sharp(raw).extract({ left: 0, top, width, height: band }).stats();
    const [r, g, b] = channels.map((channel) => channel.mean);
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! < 150;
  };
  const top = Math.round(device.safeTop * device.scale * 0.8);
  const bottom = Math.round(device.safeBottom * device.scale * 0.8);
  return { top: await dark(0, top), bottom: await dark(height - bottom, bottom) };
}

/** Rim and bezel together, as a share of the screen's width. */
const frameShare = (device: CaptureDevice): number => (device.island ? 0.034 : 0.03);

/** The screen's height when the whole device, frame included, must be `outerH` tall. */
const screenHeightFor = (device: CaptureDevice, outerH: number): number =>
  outerH / (1 + (2 * frameShare(device) * device.width) / device.height);

const SIGNAL = `<svg viewBox="0 0 18 12"><rect x="0" y="7.4" width="3.2" height="4.6" rx="1"/><rect x="4.9" y="5.1" width="3.2" height="6.9" rx="1"/><rect x="9.8" y="2.6" width="3.2" height="9.4" rx="1"/><rect x="14.7" y="0" width="3.2" height="12" rx="1"/></svg>`;
const WIFI = `<svg viewBox="0 0 17 12"><path d="M8.5 11.6 L6 9 A3.6 3.6 0 0 1 11 9 Z"/><path d="M3.7 6.5 A6.8 6.8 0 0 1 13.3 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M1.1 3.8 A10.6 10.6 0 0 1 15.9 3.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const BATTERY = `<svg viewBox="0 0 28 13"><rect x="0.6" y="0.6" width="24.2" height="11.8" rx="3.6" fill="none" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.2"/><rect x="2.4" y="2.4" width="20.6" height="8.2" rx="2.2"/><path d="M26.2 4.4 Q27.6 4.6 27.6 6.5 Q27.6 8.4 26.2 8.6 Z" opacity="0.45"/></svg>`;

/**
 * A device drawn around a captured screen: titanium rim, black bezel, and on iPhones the
 * Dynamic Island, the status bar and the home bar, as the phone shows them over the game.
 * `screenW` is the screen's width in the page's pixels; `style` places the device.
 */
function deviceHtml(
  device: CaptureDevice,
  raw: string,
  screenW: number,
  style: string,
  shadow: string,
): string {
  const tone = tones.get(raw) ?? { top: false, bottom: false };
  const pt = screenW / device.width;
  const screenH = screenW * (device.height / device.width);
  const frame = screenW * frameShare(device);
  const rim = frame * 0.32;
  const screenR = (device.island ? 55 : 30) * pt;
  const outerR = screenR + frame;
  const ink = (dark: boolean): string => (dark ? '#ffffff' : '#0b0d14');
  const phone = device.island;
  const barH = phone ? 59 * pt : 24 * pt;
  const status = phone
    ? `<div class="status" style="height:${barH}px; color:${ink(tone.top)}">
        <span class="time" style="left:${24 * pt}px; width:${80 * pt}px; font-size:${17 * pt}px">9:41</span>
        <span class="icons" style="right:${24 * pt}px; gap:${6 * pt}px">
          <i style="width:${18 * pt}px; height:${12 * pt}px">${SIGNAL}</i>
          <i style="width:${17 * pt}px; height:${12 * pt}px">${WIFI}</i>
          <i style="width:${28 * pt}px; height:${13 * pt}px">${BATTERY}</i>
        </span>
      </div>
      <div class="island" style="left:${(screenW - 126 * pt) / 2}px; top:${11 * pt}px; width:${126 * pt}px; height:${37 * pt}px">
        <b style="right:${12 * pt}px; width:${12 * pt}px; height:${12 * pt}px"></b>
      </div>`
    : `<div class="status" style="height:${barH}px; color:${ink(tone.top)}">
        <span class="time" style="left:${20 * pt}px; font-size:${13.5 * pt}px; text-align:left">9:41</span>
        <span class="icons" style="right:${20 * pt}px; gap:${6 * pt}px">
          <i style="width:${17 * pt}px; height:${12 * pt}px">${WIFI}</i>
          <i style="width:${28 * pt}px; height:${13 * pt}px">${BATTERY}</i>
        </span>
      </div>`;
  const homeW = phone ? 139 * pt : device.width * 0.3 * pt;
  const home = `<div class="home" style="left:${(screenW - homeW) / 2}px; bottom:${8 * pt}px; width:${homeW}px; height:${5 * pt}px; background:${ink(tone.bottom)}"></div>`;
  const outerW = screenW + frame * 2;
  const outerH = screenH + frame * 2;
  const button = (side: 'left' | 'right', at: number, length: number): string =>
    `<div class="button" style="${side}:${-rim * 0.9}px; top:${outerH * at}px; width:${rim * 1.6}px; height:${outerH * length}px"></div>`;
  const buttons = phone
    ? [
        button('left', 0.17, 0.045),
        button('left', 0.245, 0.075),
        button('left', 0.34, 0.075),
        button('right', 0.27, 0.115),
      ].join('')
    : '';
  return `<div class="device" style="${style}; width:${outerW}px; height:${outerH}px; border-radius:${outerR}px; padding:${rim}px; box-shadow:${shadow}">
    ${buttons}
    <div class="bezel" style="border-radius:${outerR - rim}px; padding:${frame - rim}px">
      <div class="screen" style="width:${screenW}px; height:${screenH}px; border-radius:${screenR}px">
        <img src="${url(raw)}">
        ${status}
        ${home}
      </div>
    </div>
  </div>`;
}

const DEVICE_CSS = `
.device { position: absolute; z-index: 0; background: linear-gradient(140deg, #8a909c 0%, #3c414d 18%, #1d2029 45%, #4a505c 78%, #9ba1ad 100%); }
.device .button { position: absolute; z-index: -1; border-radius: 2px; background: linear-gradient(90deg, #5b616d, #9ba1ad 50%, #3c414d); }
.bezel { width: 100%; height: 100%; background: #050608; box-shadow: inset 0 0 0 0.6px rgba(255, 255, 255, 0.18); }
.screen { position: relative; overflow: hidden; background: #000; }
.screen img { display: block; width: 100%; height: 100%; }
.status { position: absolute; left: 0; right: 0; top: 0; font-family: 'Inter', sans-serif; font-weight: 600; }
.status .time { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; justify-content: center; letter-spacing: -0.01em; }
.status .icons { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; }
.status i { display: block; }
.status svg { display: block; width: 100%; height: 100%; fill: currentColor; }
.island { position: absolute; border-radius: 999px; background: #000; }
.island b { position: absolute; top: 50%; transform: translateY(-50%); border-radius: 50%; background: radial-gradient(circle at 35% 35%, #2d3a66 0, #0c1124 55%, #05070d 100%); }
.home { position: absolute; border-radius: 999px; opacity: 0.92; }
`;

interface Layout {
  /** Design width in CSS pixels; the page is scaled to the exact output size. */
  readonly design: number;
  readonly captionHeight: number;
  readonly brandHeight: number;
  readonly bottomGap: number;
  readonly title: number;
  readonly line: number;
  readonly tile: number;
}

const PHONE: Layout = {
  design: 402,
  captionHeight: 188,
  brandHeight: 56,
  bottomGap: 26,
  title: 33,
  line: 16.5,
  tile: 54,
};
const TABLET: Layout = {
  design: 1032,
  captionHeight: 290,
  brandHeight: 104,
  bottomGap: 56,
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
  const screenH = screenHeightFor(device, outerH);
  const screenW = (screenH * device.width) / device.height;
  const outerW = screenW * (1 + 2 * frameShare(device));
  const left = (layout.design - outerW) / 2;
  const t = layout.tile;
  const [a, b, c] = theme.tiles;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${BASE_CSS}
${DEVICE_CSS}
#stage { width: ${layout.design}px; height: ${height}px; transform: scale(${k}); }
.bg { background: radial-gradient(circle at 50% ${((top + outerH * 0.4) / height) * 100}%, ${theme.glow}55 0, transparent 46%), linear-gradient(165deg, ${theme.top}, ${theme.bottom}); }
.caption { position: absolute; top: 0; height: ${top - layout.title * 0.2}px; left: ${layout.design * 0.06}px; right: ${layout.design * 0.06}px; display: flex; flex-direction: column; justify-content: center; text-align: center; }
.brand { display: flex; align-items: center; justify-content: center; gap: ${layout.title * 0.3}px; margin-bottom: ${layout.title * 0.4}px; font-weight: 700; font-size: ${layout.title * 0.7}px; letter-spacing: 0.02em; text-shadow: 0 2px 10px rgba(5, 10, 30, 0.25); }
.brand img { width: ${layout.title * 1.25}px; height: ${layout.title * 1.25}px; border-radius: 22.5%; box-shadow: 0 4px 12px rgba(0,0,0,0.3); }
h1 { font-weight: 700; font-size: ${layout.title}px; line-height: 1.12; text-wrap: balance; text-shadow: 0 2px 10px rgba(5, 10, 30, 0.25); }
p { margin-top: ${layout.title * 0.28}px; font-weight: 500; font-size: ${layout.line}px; color: rgba(255, 253, 247, 0.86); }
</style></head><body>
<div id="stage">
  <div class="bg"></div><div class="pattern"></div>
  ${deviceHtml(device, raw, screenW, `left:${left}px; top:${top}px`, `0 ${layout.tile * 0.5}px ${layout.tile}px rgba(4, 8, 26, 0.55)`)}
  <div class="deco" style="left:${left - t * 0.72}px; top:${top + outerH * 0.18}px; transform: rotate(-14deg)">${tileSvg(a!, t)}</div>
  <div class="deco" style="left:${left + outerW - t * 0.3}px; top:${top + outerH * 0.52}px; transform: rotate(12deg)">${tileSvg(b!, t * 0.86)}</div>
  <div class="deco" style="left:${left - t * 0.5}px; top:${top + outerH * 0.8}px; transform: rotate(8deg)">${tileSvg(c!, t * 0.7)}</div>
  <div class="deco" style="left:${left + outerW - t * 0.3}px; top:${top - t * 0.3}px">${sparkle(t * 0.46, '#fff6dc')}</div>
  <div class="deco" style="left:${left - t * 0.86}px; top:${top + outerH * 0.62}px">${sparkle(t * 0.26, '#f7c95e')}</div>
  <div class="caption">
    ${brand ? `<div class="brand"><img src="${MARK}"><span>Mozaik <em>Master</em></span></div>` : ''}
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
  const device = CAPTURE_DEVICES.find((d) => d.id === 'iphone-6.3')!;
  const phoneH = Math.min(height * 0.8, 840);
  const screenH = screenHeightFor(device, phoneH);
  const phoneW = (screenH * device.width) / device.height + phoneH - screenH;
  const shot = (scene: string): string => join(RAW_DIR, device.id, lang, `${scene}.png`);
  // The fan of phones keeps clear of the right edge on the taller 3:2 pictures.
  const centre = Math.min(1390, design - phoneW * 1.13 - 90);
  const phone = (scene: string, dx: number, scale: number, angle: number, z: number): string => {
    const h = phoneH * scale;
    const w = phoneW * scale;
    const screenW = ((screenH * device.width) / device.height) * scale;
    return deviceHtml(
      device,
      shot(scene),
      screenW,
      `left:${centre + dx - w / 2}px; top:${(height - h) / 2 + Math.abs(angle) * 3}px; transform: rotate(${angle}deg); z-index:${z}`,
      `0 ${phoneH * 0.05}px ${phoneH * 0.1}px rgba(4, 8, 26, 0.6)`,
    );
  };
  const phones = [
    phone('home', -phoneW * 0.7, 0.86, -8, 1),
    phone('night', phoneW * 0.7, 0.86, 8, 1),
    phone('play', 0, 1, 0, 2),
  ];
  const tile = (kind: TileKind, x: number, y: number, size: number, angle: number): string =>
    `<div class="deco" style="left:${x}px; top:${y * height}px; transform: rotate(${angle}deg)">${tileSvg(kind, size)}</div>`;
  // Tiles sit just outside the fan of phones, wherever its edges fall at this size.
  const fanLeft = centre - phoneW * 1.13;
  const fanRight = centre + phoneW * 1.13;
  const tiles = [
    tile('saffron', fanRight - 70, 0.07, 96, 14),
    tile('coral', fanLeft - 112, 0.7, 104, -12),
    tile('turquoise', fanRight - 30, 0.68, 84, -8),
    tile('aubergine', fanLeft - 20, 0.1, 70, 10),
  ];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${BASE_CSS}
${DEVICE_CSS}
#stage { width: ${design}px; height: ${height}px; transform: scale(${k}); }
.bg { background: radial-gradient(ellipse at 70% 50%, #ffd27a44 0, transparent 42%), radial-gradient(ellipse at 12% 0%, #4f7ee655 0, transparent 50%), linear-gradient(160deg, #2f5bd0, #16245a 55%, #0d1433); }
.pattern { opacity: 0.08; }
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
  <div class="copy"><img src="${MARK}"><h1>Mozaik <em>Master</em></h1><p>${copy.tagline}</p><div class="facts">${copy.facts.map((f) => `<span>${f}</span>`).join('')}</div></div>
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
  for (const device of CAPTURE_DEVICES) {
    for (const lang of STORE_LANGS) {
      for (const scene of SCENES) {
        const raw = join(RAW_DIR, device.id, lang.code, `${scene.id}.png`);
        if (existsSync(raw)) tones.set(raw, await measureTones(raw, device));
      }
    }
  }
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
