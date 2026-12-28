import { iconSvg, tileSvg, type TileKind } from '../iconArt';
import { DOC_PATHS, SUPPORT_FORM_URL } from './links';

/*
 * The game's small public website: a home page, support and privacy, in English and
 * Turkish. The App Store asks for a support URL and a privacy policy URL; GitHub Pages
 * serves what this builds (.github/workflows/site.yml).
 */

export type SiteLang = 'en' | 'tr';
export type PageId = 'home' | 'support' | 'privacy';

export interface SiteOptions {
  /** Shown on the support page when set; the GitHub form is there either way. */
  readonly supportEmail?: string | null;
  readonly appStoreUrl?: string | null;
  readonly playStoreUrl?: string | null;
}

export { REPO_URL, SUPPORT_FORM_URL } from './links';
/** The date the privacy policy below took effect; change it with the policy. */
export const POLICY_DATE = { en: '28 December 2026', tr: '28 Aralık 2026' } as const;

const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/** A support address, or null when the value is missing or does not look like one. */
export function cleanEmail(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return EMAIL.test(trimmed) ? trimmed : null;
}

/** A store link, or null unless it is an https link to that store. */
export function cleanStoreUrl(value: string | null | undefined, host: string): string | null {
  try {
    const parsed = new URL(value?.trim() ?? '');
    return parsed.protocol === 'https:' && parsed.hostname === host ? parsed.href : null;
  } catch {
    return null;
  }
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Where each page lives, from the site root. */
export function pagePath(lang: SiteLang, page: PageId): string {
  const prefix = lang === 'en' ? '' : 'tr/';
  return page === 'home' ? `${prefix}index.html` : `${prefix}${page}/index.html`;
}

/** A link from one page to another, relative so the site works under any base path. */
export function relativeLink(from: string, to: string): string {
  const depth = from.split('/').length - 1;
  const target = to.replace(/index\.html$/, '');
  return `${'../'.repeat(depth)}${target}` || './';
}

interface Words {
  readonly htmlLang: string;
  readonly nav: Readonly<Record<PageId, string>>;
  readonly other: string;
  readonly tagline: string;
  readonly lead: string;
  readonly soon: string;
  readonly appStore: string;
  readonly playStore: string;
  readonly featuresTitle: string;
  readonly features: readonly (readonly [TileKind, string, string])[];
  readonly footer: string;
  readonly support: {
    readonly title: string;
    readonly intro: string;
    readonly emailLabel: string;
    readonly formLabel: string;
    readonly formNote: string;
    readonly reply: string;
    readonly faqTitle: string;
    readonly faq: readonly (readonly [string, string])[];
  };
  readonly privacy: {
    readonly title: string;
    readonly effective: string;
    readonly sections: readonly (readonly [string, string])[];
  };
}

const WORDS: Readonly<Record<SiteLang, Words>> = {
  en: {
    htmlLang: 'en',
    nav: { home: 'Home', support: 'Support', privacy: 'Privacy' },
    other: 'Türkçe',
    tagline: 'Match three. Paint the mosaic. Rebuild the great cities of the world.',
    lead: 'A calm, clever tile puzzle for iPhone and iPad. Collect glazed tiles in threes, colour in historic mosaics and raise eighteen cities from Troy to Kyoto, each with its own music and skyline.',
    soon: 'Coming soon to the App Store and Google Play',
    appStore: 'Download on the App Store',
    playStore: 'Get it on Google Play',
    featuresTitle: 'What is inside',
    features: [
      ['cobalt', '432 levels', 'Every level is checked by a solver, so every one can be won.'],
      [
        'turquoise',
        '18 cities, 14 countries',
        'Iznik, Fez, Lisbon, Kyoto, Cusco and more, each finished with a museum treasure.',
      ],
      ['saffron', 'Music for every city', 'Each city plays its own tune, composed as you play.'],
      ['coral', 'Special tiles', 'Gold, sealed, cracked and mystery tiles keep every city fresh.'],
      [
        'green',
        'Plays offline',
        'No account and no internet needed. Your progress stays on your device.',
      ],
      [
        'aubergine',
        'For everyone',
        '13 languages, a colour-blind mode and gentle, optional reminders.',
      ],
    ],
    footer: 'All rights reserved.',
    support: {
      title: 'Support',
      intro: 'Something not working, or an idea to share? We read every message.',
      emailLabel: 'Email',
      formLabel: 'Open a support request',
      formNote: 'The request form is public on GitHub, so please do not include personal details.',
      reply: 'We usually reply within two working days.',
      faqTitle: 'Frequently asked questions',
      faq: [
        [
          'Where is my progress saved?',
          'On your device only. Mozaik Master has no account and no cloud save, so deleting the app also deletes your progress.',
        ],
        ['Do I need an internet connection?', 'No. The whole game plays offline.'],
        [
          'Are there ads or in-app purchases?',
          'Not in this version. Coins and boosters are earned by playing.',
        ],
        [
          'What is energy?',
          'Each level from Level 11 on uses 1 energy. You hold up to 5, and one comes back every 12 minutes, so an empty bar is full again within the hour. You can also refill it with coins earned in play. The daily mosaic is always free.',
        ],
        [
          'How do I turn reminders off?',
          'Open Settings in the game and switch Reminders off. They are set on your device and never sent anywhere.',
        ],
        [
          'Some colours look alike to me.',
          'Turn on Colour-blind mode in Settings. Every colour also carries its own motif on the tile.',
        ],
        [
          'How do I change the language?',
          'The game follows your device language. You can pick another one in Settings.',
        ],
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      effective: `Effective ${POLICY_DATE.en}`,
      sections: [
        [
          'In short',
          'Mozaik Master has no account and sends no data of its own anywhere. The game shows ads through Google AdMob, and AdMob collects some device data to show and measure those ads, as described below. Ads are personalised only if you allow it.',
        ],
        [
          'What stays on your device',
          'Your progress, scores and settings are stored on your device so the game can remember them. They never leave it, and they are deleted when you delete the app.',
        ],
        [
          'Advertising',
          'The game shows ads from Google AdMob: a short ad now and then between levels, and rewarded ads that you choose to watch for a booster, a second chance or a point of energy.',
        ],
        [
          'What AdMob may collect',
          "To show, limit and measure ads and to prevent ad fraud, AdMob may collect the device's advertising identifier (on iPhone and iPad only if you allow tracking when the system asks), your IP address and the approximate location it reveals, information about the device and app such as the model, system version and language, and how you interact with ads, such as views and taps. Google processes this data under its own privacy policy: https://policies.google.com/privacy and https://policies.google.com/technologies/ads",
        ],
        [
          'Your choices',
          'On iPhone and iPad the system asks whether the game may track you; if you say no, the advertising identifier is not shared and ads are not personalised, and you can change this at any time in iOS Settings > Privacy & Security > Tracking. In the European Economic Area, the United Kingdom and Switzerland the game asks for your consent before ads are personalised, and you can change your choice at any time in the game\'s Settings under "Ad privacy options". Without consent you still see ads, but they are not based on your data.',
        ],
        [
          'Internet',
          'The game itself needs no internet to play. When the device is online, the ad component connects to Google to load ads.',
        ],
        [
          'Notifications',
          'If you allow reminders, the game schedules them on your device. No server is involved, and you can turn them off at any time in Settings.',
        ],
        [
          'Children',
          'The game is suitable for all ages but is not directed at children under 13, and it does not knowingly collect personal data from them. Ads are requested without personalisation where the law requires it.',
        ],
        [
          'Changes',
          'If this policy changes, the new version will be posted on this page with a new effective date.',
        ],
        ['Contact', 'Questions about privacy are welcome through the support page.'],
      ],
    },
  },
  tr: {
    htmlLang: 'tr',
    nav: { home: 'Ana sayfa', support: 'Destek', privacy: 'Gizlilik' },
    other: 'English',
    tagline: 'Üçünü eşle, mozaiği boya. Dünyanın büyük şehirlerini yeniden kur.',
    lead: "iPhone ve iPad için sakin ama zekice bir taş bulmacası. Sırlı taşları üçer üçer topla, tarihi mozaikleri boya ve Truva'dan Kyoto'ya, her birinin kendi müziği ve manzarası olan on sekiz şehri yeniden kur.",
    soon: "Yakında App Store ve Google Play'de",
    appStore: "App Store'dan indir",
    playStore: "Google Play'den al",
    featuresTitle: 'Neler var',
    features: [
      ['cobalt', '432 seviye', 'Her seviye bir çözücüyle denendi; hepsi kazanılabilir.'],
      [
        'turquoise',
        '14 ülkeden 18 şehir',
        'İznik, Fes, Lizbon, Kyoto, Cusco ve dahası; her biri bir müze eseriyle tamamlanır.',
      ],
      [
        'saffron',
        'Her şehre kendi müziği',
        'Her şehir, sen oynarken bestelenen kendi ezgisini çalar.',
      ],
      ['coral', 'Özel taşlar', 'Altın, mühürlü, çatlak ve gizemli taşlar her şehri taze tutar.'],
      ['green', 'İnternetsiz oynanır', 'Hesap da internet de gerekmez. İlerlemen cihazında kalır.'],
      [
        'aubergine',
        'Herkes için',
        '13 dil, renk körlüğü modu ve isteğe bağlı nazik hatırlatmalar.',
      ],
    ],
    footer: 'Tüm hakları saklıdır.',
    support: {
      title: 'Destek',
      intro:
        'Bir şey çalışmıyor mu, ya da paylaşmak istediğin bir fikir mi var? Her mesajı okuyoruz.',
      emailLabel: 'E-posta',
      formLabel: 'Destek talebi oluştur',
      formNote: "Talep formu GitHub'da herkese açıktır; lütfen kişisel bilgi yazma.",
      reply: 'Genellikle iki iş günü içinde yanıt veriyoruz.',
      faqTitle: 'Sık sorulan sorular',
      faq: [
        [
          'İlerlemem nerede saklanıyor?',
          'Yalnızca cihazında. Mozaik Master’da hesap ya da bulut kaydı yok; uygulamayı silersen ilerlemen de silinir.',
        ],
        ['İnternet bağlantısı gerekiyor mu?', 'Hayır. Oyunun tamamı internetsiz oynanır.'],
        [
          'Reklam ya da uygulama içi satın alma var mı?',
          'Bu sürümde yok. Jeton ve güçlendiriciler oynayarak kazanılır.',
        ],
        [
          'Enerji nedir?',
          '11. seviyeden itibaren her seviye 1 enerji harcar. En çok 5 enerjin olur ve her 12 dakikada bir enerji geri gelir; boş çubuk bir saat içinde yeniden dolar. Oyunda kazandığın jetonlarla da doldurabilirsin. Günün mozaiği her zaman ücretsizdir.',
        ],
        [
          'Hatırlatmaları nasıl kapatırım?',
          'Oyunda Ayarlar’ı aç ve Hatırlatmalar’ı kapat. Hatırlatmalar cihazında kurulur, hiçbir yere gönderilmez.',
        ],
        [
          'Bazı renkleri ayırt edemiyorum.',
          'Ayarlar’dan Renk körlüğü modunu aç. Her rengin taşında ayrıca kendi motifi var.',
        ],
        [
          'Dili nasıl değiştiririm?',
          'Oyun cihazının dilini kullanır. Ayarlar’dan başka bir dil seçebilirsin.',
        ],
      ],
    },
    privacy: {
      title: 'Gizlilik Politikası',
      effective: `Yürürlük tarihi: ${POLICY_DATE.tr}`,
      sections: [
        [
          'Kısaca',
          "Mozaik Master'da hesap yoktur ve oyun kendisi hiçbir yere veri göndermez. Oyun Google AdMob üzerinden reklam gösterir; AdMob bu reklamları göstermek ve ölçmek için aşağıda anlatılan bazı cihaz verilerini toplar. Reklamlar yalnızca izin verirsen kişiselleştirilir.",
        ],
        [
          'Cihazında kalanlar',
          'İlerlemen, puanların ve ayarların, oyun bunları hatırlasın diye cihazında saklanır. Cihazından hiç çıkmaz ve uygulamayı sildiğinde silinir.',
        ],
        [
          'Reklamlar',
          'Oyun Google AdMob reklamları gösterir: seviyeler arasında arada bir kısa bir reklam ve güçlendirici, ikinci şans ya da enerji için kendi isteğinle izlediğin ödüllü reklamlar.',
        ],
        [
          "AdMob'un toplayabildikleri",
          "AdMob reklamları göstermek, sıklığını sınırlamak, ölçmek ve reklam sahtekarlığını önlemek için şunları toplayabilir: cihazın reklam kimliği (iPhone ve iPad'de yalnızca sistem sorduğunda takibe izin verirsen), IP adresin ve bu adresin gösterdiği yaklaşık konum, model, sistem sürümü ve dil gibi cihaz ve uygulama bilgileri, görüntüleme ve dokunma gibi reklamlarla etkileşimin. Google bu verileri kendi gizlilik politikasına göre işler: https://policies.google.com/privacy ve https://policies.google.com/technologies/ads",
        ],
        [
          'Seçimlerin',
          'iPhone ve iPad\'de sistem, oyunun seni takip edip edemeyeceğini sorar; hayır dersen reklam kimliği paylaşılmaz ve reklamlar kişiselleştirilmez, bunu istediğin an iOS Ayarlar > Gizlilik ve Güvenlik > Takip bölümünden değiştirebilirsin. Avrupa Ekonomik Alanı, Birleşik Krallık ve İsviçre\'de oyun, reklamları kişiselleştirmeden önce iznini sorar; seçimini istediğin an oyunun Ayarlar bölümündeki "Reklam gizlilik seçenekleri"nden değiştirebilirsin. İzin vermezsen de reklam görürsün, ama bu reklamlar verilerine dayanmaz.',
        ],
        [
          'İnternet',
          "Oyunu oynamak için internet gerekmez. Cihaz çevrimiçiyken reklam bileşeni reklam yüklemek için Google'a bağlanır.",
        ],
        [
          'Bildirimler',
          'Hatırlatmalara izin verirsen oyun bunları cihazında kurar. Hiçbir sunucu kullanılmaz ve Ayarlar’dan istediğin an kapatabilirsin.',
        ],
        [
          'Çocuklar',
          'Oyun her yaşa uygundur ama 13 yaşından küçük çocuklara yönelik değildir ve onlardan bilerek kişisel veri toplamaz. Yasanın gerektirdiği yerlerde reklamlar kişiselleştirilmeden istenir.',
        ],
        [
          'Değişiklikler',
          'Bu politika değişirse yeni hali, yeni yürürlük tarihiyle bu sayfada yayımlanır.',
        ],
        ['İletişim', 'Gizlilikle ilgili soruların için destek sayfasından bize ulaşabilirsin.'],
      ],
    },
  },
};

const CSS = `
:root { --navy: #1c2541; --navy-deep: #111833; --cobalt: #2448a2; --cream: #fbf5e8; --sand: #e7d6b4; --gold: #f2b94b; --ink: #1c2541; --muted: #55607e; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: var(--ink); background: var(--cream); line-height: 1.6; }
a { color: var(--cobalt); }
.bar { background: var(--navy-deep); color: #fff; }
.bar .wrap { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; padding: 14px 20px; }
.brand { display: flex; align-items: center; gap: 10px; white-space: nowrap; color: #fff; text-decoration: none; font-weight: 700; font-size: 18px; letter-spacing: 0.01em; }
.brand svg { width: 34px; height: 34px; border-radius: 22.5%; }
nav { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 15px; }
nav a { color: #dfe6ff; text-decoration: none; }
nav a[aria-current] { color: var(--gold); }
.wrap { max-width: 1040px; margin: 0 auto; }
.hero { color: #fff; background: radial-gradient(ellipse at 75% 40%, rgba(255, 210, 122, 0.28), transparent 45%), linear-gradient(160deg, #2f5bd0, #16245a 60%, #0d1433); }
.hero .wrap { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 32px; padding: 56px 20px 64px; }
.hero h1 { margin: 0; font-size: clamp(36px, 6vw, 60px); line-height: 1.05; }
.hero h1 span { color: var(--gold); }
.hero .tagline { margin: 14px 0 0; font-size: clamp(18px, 2.4vw, 22px); font-weight: 600; }
.hero .lead { margin: 14px 0 0; max-width: 34em; color: #dfe6ff; }
.hero .icon svg { width: clamp(120px, 20vw, 200px); height: auto; border-radius: 22.5%; box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35); }
.stores { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 24px; }
.pill { display: inline-block; padding: 10px 20px; border-radius: 999px; font-weight: 700; color: var(--navy-deep); background: linear-gradient(180deg, #ffe2a6, var(--gold)); text-decoration: none; }
main .wrap { padding: 40px 20px 56px; }
h2 { font-size: 28px; margin: 0 0 20px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
.card { display: flex; gap: 14px; align-items: flex-start; padding: 18px; background: #fff; border: 1px solid var(--sand); border-radius: 16px; }
.card svg { flex: none; width: 46px; height: 46px; }
.card h3 { margin: 0 0 4px; font-size: 17px; }
.card p { margin: 0; color: var(--muted); font-size: 15px; }
.doc { max-width: 760px; }
.doc h1 { font-size: 36px; margin: 0 0 6px; }
.doc .date { color: var(--muted); margin: 0 0 28px; }
.doc h2 { font-size: 20px; margin: 28px 0 6px; }
.doc p { margin: 0; }
.contact { display: grid; gap: 12px; margin: 24px 0 8px; padding: 20px; background: #fff; border: 1px solid var(--sand); border-radius: 16px; }
.contact .row { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; }
.contact .label { font-weight: 700; min-width: 70px; }
.note { color: var(--muted); font-size: 14px; }
details { padding: 14px 18px; margin: 10px 0; background: #fff; border: 1px solid var(--sand); border-radius: 12px; }
summary { cursor: pointer; font-weight: 700; }
details p { margin: 8px 0 0; color: var(--muted); }
footer { border-top: 1px solid var(--sand); color: var(--muted); font-size: 14px; }
footer .wrap { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 20px; padding: 20px; }
footer a { color: var(--muted); }
@media (max-width: 640px) { .hero .wrap { grid-template-columns: 1fr; } .hero .icon { order: -1; } }
`;

const ICON = iconSvg('full', { rounded: true });
/** The icon without its name, for the header, which prints the name beside it. */
const MARK = iconSvg('full', { rounded: true, label: false });

function shell(
  lang: SiteLang,
  page: PageId,
  title: string,
  description: string,
  body: string,
): string {
  const w = WORDS[lang];
  const here = pagePath(lang, page);
  const link = (target: PageId, targetLang: SiteLang = lang): string =>
    relativeLink(here, pagePath(targetLang, target));
  const other: SiteLang = lang === 'en' ? 'tr' : 'en';
  const navItems = (['home', 'support', 'privacy'] as const)
    .map(
      (id) =>
        `<a href="${link(id)}"${id === page ? ' aria-current="page"' : ''}>${escapeHtml(w.nav[id])}</a>`,
    )
    .join('');
  return `<!doctype html>
<html lang="${w.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="alternate" hreflang="${other}" href="${link(page, other)}">
<style>${CSS}</style>
</head>
<body>
<header class="bar"><div class="wrap">
  <a class="brand" href="${link('home')}">${MARK}<span>Mozaik Master</span></a>
  <nav>${navItems}<a href="${link(page, other)}" hreflang="${other}" lang="${other}">${w.other}</a></nav>
</div></header>
${body}
<footer><div class="wrap">
  <span>&copy; 2026 Mozaik Master. ${escapeHtml(w.footer)}</span>
  <span><a href="${link('support')}">${escapeHtml(w.nav.support)}</a> &middot; <a href="${link('privacy')}">${escapeHtml(w.nav.privacy)}</a></span>
</div></footer>
</body>
</html>
`;
}

function homePage(lang: SiteLang, options: SiteOptions): string {
  const w = WORDS[lang];
  const appStore = cleanStoreUrl(options.appStoreUrl, 'apps.apple.com');
  const playStore = cleanStoreUrl(options.playStoreUrl, 'play.google.com');
  const stores =
    appStore || playStore
      ? [
          appStore
            ? `<a class="pill" href="${escapeHtml(appStore)}">${escapeHtml(w.appStore)}</a>`
            : '',
          playStore
            ? `<a class="pill" href="${escapeHtml(playStore)}">${escapeHtml(w.playStore)}</a>`
            : '',
        ].join('')
      : `<span class="pill">${escapeHtml(w.soon)}</span>`;
  const cards = w.features
    .map(
      ([kind, title, text]) =>
        `<div class="card">${tileSvg(kind, 46)}<div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p></div></div>`,
    )
    .join('');
  const body = `<section class="hero"><div class="wrap">
  <div>
    <h1>Mozaik <span>Master</span></h1>
    <p class="tagline">${escapeHtml(w.tagline)}</p>
    <p class="lead">${escapeHtml(w.lead)}</p>
    <div class="stores">${stores}</div>
  </div>
  <div class="icon">${ICON}</div>
</div></section>
<main><div class="wrap">
  <h2>${escapeHtml(w.featuresTitle)}</h2>
  <div class="grid">${cards}</div>
</div></main>`;
  return shell(lang, 'home', `Mozaik Master: ${w.tagline}`, w.lead, body);
}

function supportPage(lang: SiteLang, options: SiteOptions): string {
  const w = WORDS[lang];
  const s = w.support;
  const email = cleanEmail(options.supportEmail);
  const emailRow = email
    ? `<div class="row"><span class="label">${escapeHtml(s.emailLabel)}</span><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></div>`
    : '';
  const faq = s.faq
    .map(
      ([q, a]) => `<details><summary>${escapeHtml(q)}</summary><p>${escapeHtml(a)}</p></details>`,
    )
    .join('');
  const body = `<main><div class="wrap doc">
  <h1>${escapeHtml(s.title)}</h1>
  <p>${escapeHtml(s.intro)}</p>
  <div class="contact">
    ${emailRow}
    <div class="row"><span class="label">GitHub</span><a href="${SUPPORT_FORM_URL}">${escapeHtml(s.formLabel)}</a></div>
    <p class="note">${escapeHtml(s.formNote)} ${escapeHtml(s.reply)}</p>
  </div>
  <h2>${escapeHtml(s.faqTitle)}</h2>
  ${faq}
</div></main>`;
  return shell(lang, 'support', `${s.title} | Mozaik Master`, s.intro, body);
}

function privacyPage(lang: SiteLang): string {
  const p = WORDS[lang].privacy;
  const sections = p.sections
    .map(([title, text]) => `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(text)}</p>`)
    .join('');
  const body = `<main><div class="wrap doc">
  <h1>${escapeHtml(p.title)}</h1>
  <p class="date">${escapeHtml(p.effective)}</p>
  ${sections}
</div></main>`;
  return shell(lang, 'privacy', `${p.title} | Mozaik Master`, p.sections[0]![1], body);
}

/** Every page of the site, keyed by its path from the site root. */
export function buildSite(options: SiteOptions = {}): Map<string, string> {
  const pages = new Map<string, string>();
  for (const lang of ['en', 'tr'] as const) {
    pages.set(pagePath(lang, 'home'), homePage(lang, options));
    pages.set(pagePath(lang, 'support'), supportPage(lang, options));
    pages.set(pagePath(lang, 'privacy'), privacyPage(lang));
  }
  return pages;
}

/** Markdown has no say over these characters in running text once they are escaped. */
const escapeMarkdown = (text: string): string => text.replace(/([\\`*_[\]<>#|])/g, '\\$1');

/**
 * The support and privacy pages as Markdown documents, one per language, keyed by their path
 * in the repository. GitHub shows them as pages; the store listing links to them.
 */
export function markdownDocs(): Map<string, string> {
  const docs = new Map<string, string>();
  const relative = (from: string, to: string): string => {
    const up = from.split('/').length - 1;
    const fromDir = from.split('/').slice(0, -1);
    const toParts = to.split('/');
    let common = 0;
    while (common < fromDir.length && fromDir[common] === toParts[common]) common++;
    return `${'../'.repeat(up - common)}${toParts.slice(common).join('/')}`;
  };
  for (const lang of ['en', 'tr'] as const) {
    const w = WORDS[lang];
    const other = lang === 'en' ? 'tr' : 'en';
    const paths = DOC_PATHS[lang];
    const s = w.support;
    const support = [
      `# Mozaik Master: ${s.title}`,
      '',
      `[${w.other}](${relative(paths.support, DOC_PATHS[other].support)})`,
      '',
      escapeMarkdown(s.intro),
      '',
      `**[${escapeMarkdown(s.formLabel)}](${SUPPORT_FORM_URL})**`,
      '',
      `${escapeMarkdown(s.formNote)} ${escapeMarkdown(s.reply)}`,
      '',
      `## ${escapeMarkdown(s.faqTitle)}`,
      '',
      ...s.faq.flatMap(([q, a]) => [`### ${escapeMarkdown(q)}`, '', escapeMarkdown(a), '']),
      `[${w.nav.privacy}](${relative(paths.support, paths.privacy)})`,
      '',
    ];
    const p = w.privacy;
    const privacy = [
      `# Mozaik Master: ${p.title}`,
      '',
      `[${w.other}](${relative(paths.privacy, DOC_PATHS[other].privacy)})`,
      '',
      `_${escapeMarkdown(p.effective)}_`,
      '',
      ...p.sections.flatMap(([title, text]) => [
        `## ${escapeMarkdown(title)}`,
        '',
        escapeMarkdown(text),
        '',
      ]),
      `[${w.nav.support}](${relative(paths.privacy, paths.support)})`,
      '',
    ];
    docs.set(paths.support, support.join('\n'));
    docs.set(paths.privacy, privacy.join('\n'));
  }
  return docs;
}
