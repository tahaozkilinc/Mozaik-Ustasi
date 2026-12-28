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
  /** "What's New" for an update; Apple asks for it on every version after the first. */
  readonly whatsNew: string;
}

/** Apple's limits, in characters. */
export const LIMITS = {
  name: 30,
  subtitle: 30,
  promotionalText: 170,
  description: 4000,
  keywords: 100,
  whatsNew: 4000,
} as const;

export const LISTINGS: readonly Listing[] = [
  {
    language: 'English (U.S.)',
    locale: 'en-US',
    name: 'Mozaik Master',
    subtitle: 'Tile Match Puzzle & Mosaics',
    promotionalText:
      'Match glazed tiles in threes, paint historic mosaics and rebuild 18 legendary cities, from Troy to Kyoto. 648 levels, and no Wi-Fi needed.',
    description: `Match three. Paint the mosaic. Rebuild the great cities of the world.

Mozaik Master is a calm, clever tile puzzle. Tap glazed tiles to gather them in your basket: every three of one colour paint that colour into the mosaic. Fill the basket's five slots with tiles that will not pair up and the level is over, so think a move ahead.

A JOURNEY THROUGH 18 CITIES
Travel from Troy, Ephesus and Ottoman Iznik to Fez, Lisbon, Kyoto, Samarkand, Cusco and beyond: 18 cities in 14 countries. Every three mosaics raise a piece of the city, and each city is crowned with a museum treasure for your album.

MUSIC FOR EVERY CITY
Each city plays its own tune in its own tradition, from the ney of Konya to the koto of Kyoto, composed while you play.

648 LEVELS, EVERY ONE WINNABLE
Every level is checked by a solver, so every puzzle can be won with the right moves. In the last cities, the mosaics draw famous landmarks.

FRESH TWISTS
Gold tiles pay extra coins. Sealed tiles wait for their number of triples. Cracked tiles must be taken before they break. Mystery tiles hide their colour until they reach the top.

HELPFUL BOOSTERS
Undo, Shuffle, an Extra slot and the Master's Hand unlock as you play, each introduced with a short card.

COMBOS, STARS AND THE GUILD
Chain triples before the hourglass runs out for big combos, earn up to three stars, fill star chests and climb the Guild of Masters.

SOMETHING NEW EVERY DAY
Come back for the daily mosaic, daily gifts and your master's streak. Energy refills within the hour on its own, and the daily mosaic is always free.

MADE FOR EVERYONE
- Plays offline, no account needed
- Free to play with optional ads: watch one for a booster, a second chance or a point of energy; no in-app purchases
- Your progress stays on your device; ads ask for your consent where the law requires it
- 13 languages
- Colour-blind mode: every colour also carries its own motif
- Optional reminders, set on your device only
- Made for iPhone and iPad, in portrait and landscape on iPad

Support: ${docUrl('support', 'en')}
Privacy: ${docUrl('privacy', 'en')}`,
    keywords:
      'triple,match3,3 tiles,zen,relaxing,brain,offline,iznik,city,travel,history,art,classic,mahjong',
    supportUrl: docUrl('support', 'en'),
    marketingUrl: 'https://tahaozkilinc.github.io/',
    privacyUrl: docUrl('privacy', 'en'),
    whatsNew: `What's new in this version:
- Free with optional ads: watch a short ad for a booster, a second chance or a point of energy when you run out.
- A short ad now and then between levels, never during play. The first 20 levels have none.
- Ads ask for your consent where the law requires it; change your choice in Settings.
- Small fixes and polish.`,
  },
  {
    language: 'Türkçe',
    locale: 'tr',
    name: 'Mozaik Master',
    subtitle: 'Taş Eşleştirme Bulmacası',
    promotionalText:
      "Sırlı taşları üçer üçer eşle, tarihi mozaikleri boya ve Truva'dan Kyoto'ya 18 efsanevi şehri yeniden kur. 648 seviye, internet gerekmez.",
    description: `Üçünü eşle, mozaiği boya. Dünyanın büyük şehirlerini yeniden kur.

Mozaik Master sakin ama zekice bir taş bulmacası. Sırlı taşlara dokunup sepetine topla: aynı renkten her üç taş, o rengi mozaiğe boyar. Sepetin beş yuvası birbiriyle eşleşmeyen taşlarla dolarsa seviye biter; bu yüzden bir hamle sonrasını düşün.

18 ŞEHİRLİK BİR YOLCULUK
Truva, Efes ve Osmanlı İznik'inden Fes, Lizbon, Kyoto, Semerkant, Cusco ve ötesine: 14 ülkeden 18 şehir. Her üç mozaik şehrin bir parçasını kurar; her şehir, albümüne girecek bir müze eseriyle taçlanır.

HER ŞEHRE KENDİ MÜZİĞİ
Her şehir kendi geleneğinden kendi ezgisini çalar: Konya'da ney, Kyoto'da koto. Ezgiler sen oynarken bestelenir.

HEPSİ KAZANILABİLİR 648 SEVİYE
Her seviye bir çözücüyle denendi; doğru hamlelerle her bulmaca kazanılır. Son şehirlerde mozaikler ünlü simge yapıların silüetlerini çizer.

YENİ SÜRPRİZLER
Altın taşlar fazladan jeton kazandırır. Mühürlü taşlar üzerindeki sayı kadar üçlüyü bekler. Çatlak taşlar kırılmadan alınmalıdır. Gizemli taşlar en üste gelene kadar rengini saklar.

YARDIMCI GÜÇLENDİRİCİLER
Geri al, Karıştır, Ekstra yuva ve Usta eli oynadıkça açılır; her biri kısa bir kartla tanıtılır.

KOMBOLAR, YILDIZLAR VE LONCA
Kum saati bitmeden üçlüleri art arda yap, büyük kombolar kazan; üç yıldıza kadar topla, yıldız sandıklarını doldur ve Ustalar Loncası'nda yüksel.

HER GÜN YENİ BİR ŞEY
Günün mozaiği, günlük hediyeler ve usta serin için her gün geri gel. Enerji bir saat içinde kendiliğinden dolar; günün mozaiği her zaman ücretsizdir.

HERKES İÇİN
- İnternetsiz de oynanır, hesap gerekmez
- Ücretsiz; isteğe bağlı reklam izleyerek güçlendirici, ikinci şans ya da enerji kazanırsın; uygulama içi satın alma yok
- İlerlemen cihazında kalır; reklamlar, yasanın istediği yerlerde iznini sorar
- 13 dil
- Renk körlüğü modu: her rengin taşında ayrıca kendi motifi var
- İsteğe bağlı hatırlatmalar, yalnızca cihazında kurulur
- iPhone ve iPad için; iPad'de dikey ve yatay

Destek: ${docUrl('support', 'tr')}
Gizlilik: ${docUrl('privacy', 'tr')}`,
    keywords:
      'üçlü,çini,iznik,zeka,rahatlatıcı,internetsiz,şehir,tarih,sanat,klasik,eşleştir,3lü,oyun,bulmaca',
    supportUrl: docUrl('support', 'tr'),
    marketingUrl: 'https://tahaozkilinc.github.io/',
    privacyUrl: docUrl('privacy', 'tr'),
    whatsNew: `Bu sürümde yenilikler:
- Ücretsiz, isteğe bağlı reklamlar: enerjin bitince ya da zorlandığında kısa bir reklam izleyip güçlendirici, ikinci şans ya da enerji kazan.
- Seviyeler arasında arada bir kısa reklam; oyun sırasında asla. İlk 20 seviyede reklam yok.
- Reklamlar, yasanın istediği yerlerde iznini sorar; seçimini Ayarlar'dan değiştirebilirsin.
- Küçük düzeltmeler ve iyileştirmeler.`,
  },
];

/** Pasted into App Review Information > Notes. */
/**
 * The review notes: the answers App Review asked for under Guideline 2.1 (Information
 * Needed), kept here so every later submission carries them. At most 4000 characters.
 */
export const REVIEW_NOTES = `1. SCREEN RECORDING
A recording made on an iPhone with the latest iOS is attached to our reply in App Store Connect. It starts at launch and shows the typical flow: the intro, the home screen, a level from start to win, a lost level, the city being built, the Cities, Album, Daily mosaic, Bazaar and Settings screens. The app has no accounts, no user-generated content and no paid content.

2. PURPOSE AND AUDIENCE
Mozaik Master is a single-player tile-matching puzzle for teens and adults who enjoy calm, short puzzle sessions, rated 4+. Each level is a glazed tile mosaic inspired by a historic city (Troy, Ephesus, Kyoto, Cairo and 14 more). The player clears tiles in threes and every finished mosaic rebuilds a piece of that city. It offers a relaxing, offline brain game that also shows the decorative arts of 18 cultures.

3. HOW TO USE THE MAIN FEATURES
No sign-in, no setup and no sample files are needed. Open the app and tap Level 1 (the red Play button). A short tutorial shows the rule: tap a free tile on the board to move it into the tray at the bottom; three tiles of one colour clear. Clear the board to win; the level is lost when the five tray slots fill without a triple. Boosters (Undo, Shuffle, Extra slot, Master's hand) sit under the tray. Each level from Level 11 on uses 1 energy; energy refills by itself (1 point every 12 minutes, 5 at most) or with coins earned in play, and the Daily mosaic is always free. From the home screen: Cities (18 cities, 648 levels), Album (finished mosaics), Daily mosaic (one new puzzle a day), Bazaar (explains that coins and boosters are earned by playing), Settings (language, sound, music, vibration, colour-blind mode, reminders).

4. EXTERNAL SERVICES
Advertising only: Google AdMob (Google Mobile Ads SDK with Google's User Messaging Platform). Rewarded ads are optional and offered for a booster, a second chance after a lost level, or 1 energy when energy runs out; an interstitial ad may show between levels, never during play, from Level 21 on and at most every third level. In the EEA, the UK and Switzerland Google's consent form appears before ads are personalised; the iOS App Tracking Transparency prompt appears before any ad is requested, and ads are not personalised if the player declines. The choice can be changed in Settings > Ad privacy options. The game has no server, login, analytics or AI service; progress is saved on the device only. Optional reminders (energy full again, the daily gift) are local notifications scheduled on the device. Music and sounds are generated inside the app.

5. REGIONAL DIFFERENCES
None. The app works the same in every region. It follows the device language (13 languages) and the sky follows the device clock (day and night).

6. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
Not applicable. All art is original, drawn by the app in code in the style of traditional tile work; no photos, logos or protected material are used. The fonts are licensed under the SIL Open Font License.

7. IN-APP PURCHASES
None. Nothing can be bought with money. Coins and boosters are earned by playing or by watching an optional rewarded ad.`;
