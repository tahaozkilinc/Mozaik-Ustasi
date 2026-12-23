/*
 * The App Store product page text, ready to paste into App Store Connect. English (U.S.)
 * is the primary language; Turkish is added as a localization. listing.test.ts holds the
 * text to Apple's length limits, and guide.ts prints it into the PDF guide.
 */

import { docUrl } from '../site/links';

/** The website, once GitHub Pages is switched on. The store links point at docs/ instead. */
export const SITE_URL = 'https://tahaozkilinc.github.io/Mozaik-Ustasi/';

export interface Listing {
  readonly language: string;
  /** The language's code in App Store Connect. */
  readonly locale: 'en-US' | 'tr';
  readonly name: string;
  readonly subtitle: string;
  readonly promotionalText: string;
  readonly description: string;
  readonly keywords: string;
  readonly supportUrl: string;
  readonly marketingUrl: string;
  readonly privacyUrl: string;
}

/** Apple's limits, in characters. */
export const LIMITS = {
  name: 30,
  subtitle: 30,
  promotionalText: 170,
  description: 4000,
  keywords: 100,
} as const;

export const LISTINGS: readonly Listing[] = [
  {
    language: 'English (U.S.)',
    locale: 'en-US',
    name: 'Mozaik Master',
    subtitle: 'Tile Match Puzzle & Mosaics',
    promotionalText:
      'Match glazed tiles in threes, paint historic mosaics and rebuild 18 legendary cities, from Troy to Kyoto. 432 levels, and no Wi-Fi needed.',
    description: `Match three. Paint the mosaic. Rebuild the great cities of the world.

Mozaik Master is a calm, clever tile puzzle. Tap glazed tiles to gather them in your basket: every three of one colour paint that colour into the mosaic. Fill the basket's five slots with tiles that will not pair up and the level is over, so think a move ahead.

A JOURNEY THROUGH 18 CITIES
Travel from Troy, Ephesus and Ottoman Iznik to Fez, Lisbon, Kyoto, Samarkand, Cusco and beyond: 18 cities in 14 countries. Every two mosaics raise a piece of the city, and each city is crowned with a museum treasure for your album.

MUSIC FOR EVERY CITY
Each city plays its own tune in its own tradition, from the ney of Konya to the koto of Kyoto, composed while you play.

432 LEVELS, EVERY ONE WINNABLE
Every level is checked by a solver, so every puzzle can be won with the right moves. In the last cities, the mosaics draw famous landmarks.

FRESH TWISTS
Gold tiles pay extra coins. Sealed tiles wait for their number of triples. Cracked tiles must be taken before they break. Mystery tiles hide their colour until they reach the top.

HELPFUL BOOSTERS
Undo, Shuffle, an Extra slot and the Master's Hand unlock as you play, each introduced with a short card.

COMBOS, STARS AND THE GUILD
Chain triples before the hourglass runs out for big combos, earn up to three stars, fill star chests and climb the Guild of Masters.

SOMETHING NEW EVERY DAY
Come back for the daily mosaic, daily gifts and your master's streak.

MADE FOR EVERYONE
- Plays fully offline, no account needed
- No ads and no in-app purchases in this version
- Your progress stays on your device; no data is collected
- 13 languages
- Colour-blind mode: every colour also carries its own motif
- Optional reminders, set on your device only
- Made for iPhone and iPad, in portrait and landscape on iPad

Support: ${docUrl('support', 'en')}
Privacy: ${docUrl('privacy', 'en')}`,
    keywords:
      'triple,match3,3 tiles,zen,relaxing,brain,offline,iznik,city,travel,history,art,classic,mahjong',
    supportUrl: docUrl('support', 'en'),
    marketingUrl: '',
    privacyUrl: docUrl('privacy', 'en'),
  },
  {
    language: 'Türkçe',
    locale: 'tr',
    name: 'Mozaik Master',
    subtitle: 'Taş Eşleştirme Bulmacası',
    promotionalText:
      "Sırlı taşları üçer üçer eşle, tarihi mozaikleri boya ve Truva'dan Kyoto'ya 18 efsanevi şehri yeniden kur. 432 seviye, internet gerekmez.",
    description: `Üçünü eşle, mozaiği boya. Dünyanın büyük şehirlerini yeniden kur.

Mozaik Master sakin ama zekice bir taş bulmacası. Sırlı taşlara dokunup sepetine topla: aynı renkten her üç taş, o rengi mozaiğe boyar. Sepetin beş yuvası birbiriyle eşleşmeyen taşlarla dolarsa seviye biter; bu yüzden bir hamle sonrasını düşün.

18 ŞEHİRLİK BİR YOLCULUK
Truva, Efes ve Osmanlı İznik'inden Fes, Lizbon, Kyoto, Semerkant, Cusco ve ötesine: 14 ülkeden 18 şehir. Her iki mozaik şehrin bir parçasını kurar; her şehir, albümüne girecek bir müze eseriyle taçlanır.

HER ŞEHRE KENDİ MÜZİĞİ
Her şehir kendi geleneğinden kendi ezgisini çalar: Konya'da ney, Kyoto'da koto. Ezgiler sen oynarken bestelenir.

HEPSİ KAZANILABİLİR 432 SEVİYE
Her seviye bir çözücüyle denendi; doğru hamlelerle her bulmaca kazanılır. Son şehirlerde mozaikler ünlü simge yapıların silüetlerini çizer.

YENİ SÜRPRİZLER
Altın taşlar fazladan jeton kazandırır. Mühürlü taşlar üzerindeki sayı kadar üçlüyü bekler. Çatlak taşlar kırılmadan alınmalıdır. Gizemli taşlar en üste gelene kadar rengini saklar.

YARDIMCI GÜÇLENDİRİCİLER
Geri al, Karıştır, Ekstra yuva ve Usta eli oynadıkça açılır; her biri kısa bir kartla tanıtılır.

KOMBOLAR, YILDIZLAR VE LONCA
Kum saati bitmeden üçlüleri art arda yap, büyük kombolar kazan; üç yıldıza kadar topla, yıldız sandıklarını doldur ve Ustalar Loncası'nda yüksel.

HER GÜN YENİ BİR ŞEY
Günün mozaiği, günlük hediyeler ve usta serin için her gün geri gel.

HERKES İÇİN
- Tamamen internetsiz oynanır, hesap gerekmez
- Bu sürümde reklam ve uygulama içi satın alma yok
- İlerlemen cihazında kalır; hiçbir veri toplanmaz
- 13 dil
- Renk körlüğü modu: her rengin taşında ayrıca kendi motifi var
- İsteğe bağlı hatırlatmalar, yalnızca cihazında kurulur
- iPhone ve iPad için; iPad'de dikey ve yatay

Destek: ${docUrl('support', 'tr')}
Gizlilik: ${docUrl('privacy', 'tr')}`,
    keywords:
      'üçlü,çini,iznik,zeka,rahatlatıcı,internetsiz,şehir,tarih,sanat,klasik,eşleştir,3lü,oyun,bulmaca',
    supportUrl: docUrl('support', 'tr'),
    marketingUrl: '',
    privacyUrl: docUrl('privacy', 'tr'),
  },
];

/** Pasted into App Review Information > Notes. */
export const REVIEW_NOTES = `Mozaik Master is a single-player tile puzzle that works fully offline. There is no account or sign-in, and no server.

How to play: tap a tile on the board to move it to the basket at the bottom. Three tiles of one colour clear and paint that colour into the mosaic at the top. The level is lost if the five basket slots fill with tiles that do not make a triple.

This version has no ads, no in-app purchases and no tracking. Progress is stored on the device only. Optional reminders are local notifications, asked for only after the fifth level.`;
