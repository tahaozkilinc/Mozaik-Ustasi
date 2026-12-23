import type { Plugin } from 'vite';

/** Same face and version as the bundled npm package, served from a CDN the claude.ai page allows. */
const FONT_CDN = 'https://cdn.jsdelivr.net/npm/@fontsource/el-messiri@5.3.1';
const FONT_WEIGHTS = ['400', '500', '600', '700'];

const SEARCH_TEXT =
  'Mozaik Ustası, renkli taşları üçlü eşleştirip mozaik desenlerini boyadığın bir bulmaca oyunu. ' +
  'Tezgahtaki yığınların en üstteki taşına dokunup sepete atarsın; aynı renkten üç taş mozaiğe uçar, ' +
  'sepet dolarsa seviye biter. İznik renkleriyle çini, Roma mozaiği, kilim, zellige, azulejo, talavera, ' +
  'seigaiha, girih, Delft mavisi, jaali, fayans, Fars halısı, tocapu, altın mozaik, kesme çini ve batik desenli 432 seviye; altın, mühürlü, ' +
  'çatlak ve gizemli özel taşlar, simge yapıların silüetleri, müze eserlerinden ' +
  'mozaikler, günlük mozaik ve Türkiye, Fas, Portekiz, Meksika, Japonya, Özbekistan, Hollanda, Hindistan, ' +
  "Mısır, İran, Peru, İtalya, İspanya ve Endonezya'dan on sekiz şehri yeniden kurduğun bir albüm var; her şehrin kendi müziği ve günün " +
  'saatine göre değişen, kuşların uçtuğu manzarası var. Puan, yıldız ve sıralama listesi. Üçlü eşleştirme (triple match) türünde.';

/** The claude.ai page only runs web code, so the native bridge is replaced by its web behaviour. */
const STUBS: Record<string, string> = {
  '@capacitor/core':
    "export const Capacitor = { isNativePlatform: () => false, getPlatform: () => 'web' };",
  // Ads load only inside the phone app; this keeps the plugin out of the page.
  '@capacitor-community/admob': 'export const AdMob = {};',
  '@capacitor/haptics':
    'export const Haptics = {}; export const ImpactStyle = {}; export const NotificationType = {};',
  // Reminders exist only in the phone app.
  '@capacitor/local-notifications': 'export const LocalNotifications = {};',
};

const STUB_PREFIX = '\0mozaik-artifact:';
const EMPTY_CSS = `${STUB_PREFIX}empty.css`;
const VITE_HELPERS = /^\0?vite\//;

/**
 * `vite build --mode artifact`: a variant for a claude.ai page, which refuses service workers
 * and only loads fonts from a few CDNs. The bundle must hold project code only, so anything
 * from node_modules is either stubbed or fails the build.
 */
export function artifactPlugin(): Plugin {
  return {
    name: 'mozaik-artifact',
    enforce: 'pre',
    apply: (_, env) => env.command === 'build' && env.mode === 'artifact',
    resolveId(source) {
      if (source.startsWith('@fontsource/')) return EMPTY_CSS;
      if (source in STUBS) return STUB_PREFIX + source;
      return null;
    },
    load(id) {
      if (id === EMPTY_CSS) return '';
      if (id.startsWith(STUB_PREFIX)) return STUBS[id.slice(STUB_PREFIX.length)] ?? null;
      return null;
    },
    transformIndexHtml(html) {
      const fonts = FONT_WEIGHTS.map(
        (weight) => `    <link rel="stylesheet" href="${FONT_CDN}/${weight}.css" />`,
      ).join('\n');
      return html
        .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '')
        .replace(
          '</title>',
          `</title>\n    <meta name="claude:search" content="${SEARCH_TEXT}" />\n${fonts}`,
        );
    },
    generateBundle(_, bundle) {
      const foreign = Object.values(bundle).flatMap((file) =>
        file.type === 'chunk'
          ? file.moduleIds.filter(
              (id) => id.includes('node_modules') && !VITE_HELPERS.test(id) && !id.startsWith('\0'),
            )
          : [],
      );
      if (foreign.length > 0) {
        this.error(`artifact bundle must not include dependencies: ${foreign.join(', ')}`);
      }
    },
  };
}
