import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser } from 'playwright';
import { escapeHtml } from '../site/site';
import { LIMITS, LISTINGS, REVIEW_NOTES, SITE_URL, type Listing } from './listing';
import { OUT_DIR, SCENES } from './plan';

/*
 * The App Store Connect guide as a PDF, in Turkish: which text goes in which field, which
 * picture goes in which slot, and the answers for the privacy, age and price forms.
 */

const FILE = 'Mozaik-Master-App-Store-Rehberi.pdf';
const url = (path: string): string => pathToFileURL(resolve(path)).href;
const FONT = pathToFileURL(
  resolve('node_modules/@fontsource/el-messiri/files/el-messiri-latin-ext-700-normal.woff2'),
).href;
const FONT_LATIN = pathToFileURL(
  resolve('node_modules/@fontsource/el-messiri/files/el-messiri-latin-700-normal.woff2'),
).href;

const field = (label: string, value: string, limit?: number): string => `
  <div class="field">
    <div class="label">${escapeHtml(label)}${limit ? `<span>${value.length} / ${limit}</span>` : ''}</div>
    <div class="value">${escapeHtml(value)}</div>
  </div>`;

function listingSection(listing: Listing, title: string): string {
  return `<h2>${escapeHtml(title)}</h2>
  ${field('Name (Ad)', listing.name, LIMITS.name)}
  ${field('Subtitle (Alt başlık)', listing.subtitle, LIMITS.subtitle)}
  ${field('Promotional Text (Tanıtım metni)', listing.promotionalText, LIMITS.promotionalText)}
  ${field('Keywords (Anahtar kelimeler)', listing.keywords, LIMITS.keywords)}
  ${field('Support URL', listing.supportUrl)}
  ${field('Marketing URL', listing.marketingUrl)}
  ${field('Privacy Policy URL', listing.privacyUrl)}
  ${field('Description (Açıklama)', listing.description, LIMITS.description)}`;
}

const rows = (items: readonly (readonly [string, string])[]): string =>
  `<table>${items.map(([a, b]) => `<tr><th>${escapeHtml(a)}</th><td>${escapeHtml(b)}</td></tr>`).join('')}</table>`;

/** Small copies of the pictures, so the PDF stays light. Filled in before the page is built. */
const thumbs = new Map<string, string>();

const image = (path: string, width: string): string => {
  const small = thumbs.get(path);
  return small ? `<img src="${url(small)}" style="width:${width}">` : '';
};

/** Draws each picture at a modest width and keeps it as a JPEG. */
async function makeThumbs(browser: Browser, paths: readonly string[]): Promise<void> {
  const dir = 'artifacts/store/tmp/thumbs';
  mkdirSync(dir, { recursive: true });
  const page = await browser.newPage();
  for (const [index, path] of paths.entries()) {
    if (!existsSync(path)) continue;
    // A file page, since a blank page may not load pictures from disk.
    const holder = join(dir, 'holder.html');
    writeFileSync(
      holder,
      `<body style="margin:0"><img src="${url(path)}" style="display:block;width:100%">`,
    );
    await page.goto(url(holder));
    await page.locator('img').evaluate((img: HTMLImageElement) => img.decode());
    const ratio = await page
      .locator('img')
      .evaluate((img: HTMLImageElement) => img.naturalHeight / img.naturalWidth);
    const width = ratio > 1 ? 360 : 1400;
    await page.setViewportSize({ width, height: Math.round(width * ratio) });
    const small = join(dir, `${index}.jpg`);
    await page.screenshot({ path: small, type: 'jpeg', quality: 82 });
    thumbs.set(path, small);
  }
  await page.close();
}

const shotPaths = (): string[] =>
  SCENES.map((scene, index) =>
    join(
      OUT_DIR,
      'screenshots',
      'tr',
      'iphone-6.3',
      `${String(index + 1).padStart(2, '0')}-${scene.id}.png`,
    ),
  );
const HEADER = join(OUT_DIR, 'header', 'tr', 'header-3840x1646.jpg');
const ICON = 'assets/icon-only.png';

function html(): string {
  const [en, tr] = LISTINGS as [Listing, Listing];
  const shots = shotPaths()
    .map((path) => image(path, '11.5%'))
    .join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
@font-face { font-family: 'El Messiri'; font-weight: 700; src: url('${FONT_LATIN}') format('woff2'); unicode-range: U+0000-00FF; }
@font-face { font-family: 'El Messiri'; font-weight: 700; src: url('${FONT}') format('woff2'); unicode-range: U+0100-024F; }
@page { size: A4; margin: 16mm 15mm 18mm; }
body { font-variant-ligatures: none; font-feature-settings: 'liga' 0, 'clig' 0; font-family: 'DejaVu Sans', Arial, sans-serif; font-size: 9.6pt; line-height: 1.5; color: #1c2541; }
h1, h2, h3 { font-family: 'El Messiri', serif; color: #1c2541; }
h1 { font-size: 26pt; margin: 0; }
h2 { font-size: 16pt; margin: 22px 0 8px; padding-bottom: 4px; border-bottom: 2px solid #f2b94b; break-after: avoid; }
h3 { font-size: 12pt; margin: 14px 0 4px; break-after: avoid; }
.cover { display: flex; gap: 18px; align-items: center; padding: 18px; border-radius: 14px; color: #fff; background: linear-gradient(160deg, #2f5bd0, #16245a); }
.cover h1 { color: #fff; }
.cover p { margin: 4px 0 0; color: #dfe6ff; }
.cover img { width: 92px; height: 92px; border-radius: 22.5%; }
.field { margin: 8px 0; break-inside: avoid; }
.label { display: flex; justify-content: space-between; font-weight: 700; font-size: 8.6pt; color: #2448a2; }
.label span { color: #55607e; font-weight: 400; }
.value { white-space: pre-wrap; padding: 7px 9px; background: #fbf5e8; border: 1px solid #e7d6b4; border-radius: 6px; font-size: 9pt; }
table { width: 100%; border-collapse: collapse; margin: 6px 0; }
th, td { text-align: left; vertical-align: top; padding: 5px 7px; border-bottom: 1px solid #e7d6b4; }
th { width: 34%; color: #2448a2; }
ol, ul { padding-left: 18px; margin: 6px 0; }
li { margin: 3px 0; }
.note { padding: 8px 10px; background: #eef3ff; border-left: 4px solid #2448a2; border-radius: 4px; margin: 8px 0; }
.shots { display: flex; gap: 1%; margin: 8px 0; }
.shots img { border-radius: 6px; }
.wide img { width: 100%; border-radius: 8px; margin: 6px 0; }
.page { break-before: page; }
code { font-family: 'DejaVu Sans Mono', monospace; font-size: 8.6pt; }
</style></head><body>

<div class="cover">
  ${image(ICON, '92px')}
  <div><h1>Mozaik Master</h1><p>App Store ürün sayfası rehberi: metinler, görseller ve form cevapları</p></div>
</div>

<h2>Önce yapılacak üç şey</h2>
<ol>
  <li><b>Destek sitesini aç.</b> GitHub'da depo sayfası &gt; Settings &gt; Pages &gt; Build and deployment &gt; Source: <b>GitHub Actions</b>. Sonra Actions &gt; Website &gt; Run workflow. Birkaç dakika sonra site şu adreste açılır: <code>${SITE_URL}</code></li>
  <li><b>Destek e-postası (önerilir).</b> Settings &gt; Secrets and variables &gt; Actions &gt; Variables &gt; New repository variable: ad <code>SUPPORT_EMAIL</code>, değer: destek için kullanacağın adres (örneğin bu iş için açacağın ayrı bir adres). Website iş akışını yeniden çalıştır. Değişken yoksa destek sayfası yalnızca GitHub talep formunu gösterir; Apple için bu da çalışan bir iletişim yoludur.</li>
  <li><b>Yeni build'i seç.</b> Yeni ikon ve "Mozaik Master" adıyla yeni bir build yüklendi. App Store Connect &gt; TestFlight'ta "Processing" bitince sürüm sayfasında Build bölümünden en yüksek numaralı 1.0.0 build'ini seç.</li>
</ol>

<h2>Bir bakışta</h2>
${rows([
  ['Uygulama adı', 'Mozaik Master'],
  ['Bundle ID', 'com.mozaikustasi.game'],
  ['Birincil dil', 'English (U.S.); Türkçe ikinci yerelleştirme olarak eklenir'],
  ['Kategori', 'Games; alt kategoriler: Puzzle ve Casual'],
  ['Fiyat', 'Free (ücretsiz), tüm ülke ve bölgeler'],
  ['Yaş sınırı', '4+ (tüm sorulara Hayır / Yok)'],
  ['App Privacy', 'Data Not Collected (veri toplanmıyor)'],
  ['Support URL', en.supportUrl],
  ['Privacy Policy URL', en.privacyUrl],
  ['Marketing URL', en.marketingUrl],
  ['Copyright', '2026 + Apple Developer hesabındaki adın ya da şirket adın'],
  ['Şifreleme', 'Soru gelmez: uygulama "standart dışı şifreleme yok" bilgisini kendisi bildiriyor'],
])}

<div class="page"></div>
${listingSection(en, 'İngilizce (U.S.) metinler')}

<div class="page"></div>
${listingSection(tr, 'Türkçe metinler')}
<div class="note">Türkçe metinleri eklemek için: App Store Connect &gt; uygulaman &gt; sağ üstteki dil menüsü (English (U.S.)) &gt; Türkçe'yi ekle. Ad, alt başlık, açıklama, anahtar kelimeler, URL'ler ve ekran görüntüleri her dilde ayrı girilir.</div>

<div class="page"></div>
<h2>Formlar</h2>
<h3>App Information</h3>
${rows([
  ['Name / Subtitle', 'Yukarıdaki metinler (her dilde)'],
  ['Category', 'Primary: Games. Subcategory 1: Puzzle. Subcategory 2: Casual.'],
  ['Content Rights', '"Does your app contain, show, or access third-party content?" > No'],
  [
    'Age Rating',
    'Edit > her soruya None / No. Reklam yok, kumar yok, kullanıcı içeriği yok, web tarayıcı yok, sohbet yok. Sonuç: 4+',
  ],
])}
<h3>App Privacy</h3>
<ol>
  <li>Privacy Policy URL: <code>${en.privacyUrl}</code></li>
  <li>Get Started &gt; "Do you or your third-party partners collect data from this app?" &gt; <b>No, we do not collect data from this app</b></li>
  <li>Publish. Sayfada "Data Not Collected" görünür.</li>
</ol>
<h3>Pricing and Availability</h3>
<p>Price: Free (0). Availability: All Countries or Regions. Uygulama içi satın alma eklenmediği için In-App Purchases bölümü boş kalır.</p>
<h3>Sürüm sayfası (1.0 Prepare for Submission)</h3>
${rows([
  ['Version', '1.0.0'],
  ['Copyright', '2026 + hesabındaki ad'],
  ['Build', 'TestFlight işlemi biten en yüksek numaralı 1.0.0 build'],
  ['Sign-In required', 'No (hesap yok)'],
  ['Contact Information', 'Kendi adın, telefonun ve e-postan (yalnızca Apple görür)'],
  [
    'Version Release',
    'Manually release (onaydan sonra yayın tarihini sen seçersin) ya da Automatically',
  ],
])}
${field('App Review Information > Notes', REVIEW_NOTES)}

<div class="page"></div>
<h2>Görseller: hangi dosya nereye</h2>
<p>iPhone 6.3" ekran görüntüleri, header ve arama görselleri ayrıca tek tek de gönderildi; dosya adında görselin türü, dili ve boyutu yazar (örneğin <code>iPhone-TR-01-play.png</code>, <code>Header-EN-3840x1646.jpg</code>). Bütün set üç zip içinde: <code>1-iPhone-ekran-goruntuleri</code>, <code>2-iPad-ekran-goruntuleri</code> ve <code>3-ikon-header-arama</code>. Ekran görüntüleri sıralı: 01'den 08'e doğru yükle.</p>
${rows([
  [
    'App icon',
    'icon/AppIcon-1024.png (1024 x 1024). Build ile birlikte gelir; ayrıca istenirse bu dosya.',
  ],
  [
    'iPhone 6.1" / 6.3"',
    'screenshots/en/iphone-6.3/ (1206 x 2622), Türkçe için screenshots/tr/iphone-6.3/',
  ],
  ['iPhone 6.9"', 'screenshots/en/iphone-6.9/ (1320 x 2868), Türkçe: screenshots/tr/iphone-6.9/'],
  [
    'iPad 13"',
    "screenshots/en/ipad-13/ (2064 x 2752), Türkçe: screenshots/tr/ipad-13/. Uygulama iPad'de de çalıştığı için gerekir.",
  ],
  ['Header', 'header/en/ ve header/tr/: 5244 x 2950 ve 3840 x 1646'],
  ['Search results', 'search/en/ ve search/tr/: 5244 x 2950, 3840 x 2560, 1920 x 1280'],
  ['App Preview (video)', 'İsteğe bağlı; boş bırakılabilir'],
])}
<div class="shots">${shots}</div>
<div class="wide">${image(HEADER, '100%')}</div>

<h2>Reklamlar açılınca değişecekler</h2>
<p>Bu build reklamsız. AdMob anahtarları eklenip reklamlı build yüklendiğinde şunlar da güncellenmeli:</p>
<ul>
  <li>Gizlilik politikası (sitede Reklamlar bölümü) ve App Privacy cevapları: AdMob'un topladığı veriler (cihaz kimliği, reklam verileri, yaklaşık konum gibi) tek tek işaretlenir.</li>
  <li>Yaş sınırı formunda "Advertising" sorusu Evet olur.</li>
  <li>Açıklamadaki "No ads and no in-app purchases in this version" satırı ve destek sayfasındaki ilgili cevap değişir.</li>
  <li>Uygulama, reklam takibi için izin penceresi (App Tracking Transparency) gösterir; App Review notlarına bu eklenir.</li>
</ul>
</body></html>`;
}

const browser = await chromium.launch();
try {
  mkdirSync(OUT_DIR, { recursive: true });
  const page = await browser.newPage();
  const tmp = join('artifacts/store/tmp', 'guide.html');
  mkdirSync('artifacts/store/tmp', { recursive: true });
  await makeThumbs(browser, [ICON, HEADER, ...shotPaths()]);
  writeFileSync(tmp, html());
  await page.goto(url(tmp));
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: join(OUT_DIR, FILE),
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate:
      '<div style="width:100%;font-size:7pt;color:#55607e;text-align:center;font-family:Arial">Mozaik Master: App Store rehberi, sayfa <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    margin: { top: '16mm', bottom: '18mm', left: '15mm', right: '15mm' },
  });
  console.log(join(OUT_DIR, FILE));
} finally {
  await browser.close();
}
