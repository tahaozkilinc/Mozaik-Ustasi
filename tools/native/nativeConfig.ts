/*
 * Security and ad settings for the generated Android and iOS projects. The android/ and
 * ios/ folders are recreated by `npx cap add` on every build, so these edits run each time
 * (tools/native/configure-*.ts) and stop the build if a template ever stops matching.
 */

export type NativePlatform = 'android' | 'ios';

/** Google's sample AdMob app ids: they only ever serve test ads. */
export const TEST_APP_IDS: Record<NativePlatform, string> = {
  android: 'ca-app-pub-3940256099942544~3347511713',
  ios: 'ca-app-pub-3940256099942544~1458002511',
};

const APP_ID_PATTERN = /^ca-app-pub-\d{16}~\d{10}$/;
const UNIT_PATTERN = /^ca-app-pub-\d{16}\/\d{10}$/;
const TEST_PUBLISHER = 'ca-app-pub-3940256099942544';

export type BuildEnv = Readonly<Record<string, string | undefined>>;

export interface AdSetup {
  readonly live: boolean;
  /** The AdMob app id, or null for a build with no ads at all (ADS_OFF=1). */
  readonly appId: string | null;
}

/** Native plugins the app ships with ads; without ads the AdMob plugin is left out. */
export const AD_PLUGIN = '@capacitor-community/admob';

/**
 * A store build (ADS_LIVE=1) needs every real AdMob id for its platform and fails without
 * them; any other build uses Google's test ids whatever secrets are present, so testers can
 * never click real ads. An iOS build can also leave ads out altogether (ADS_OFF=1): no
 * AdMob SDK, no tracking prompt, no ad offers in the game.
 */
export function adSetup(platform: NativePlatform, env: BuildEnv): AdSetup {
  if (env.ADS_OFF === '1') {
    if (platform !== 'ios') throw new Error('ADS_OFF is only supported for iOS builds');
    if (env.ADS_LIVE === '1') throw new Error('ADS_OFF and ADS_LIVE cannot both be set');
    if (env.VITE_ADS_OFF !== '1') throw new Error('ADS_OFF needs VITE_ADS_OFF=1 for the game too');
    return { live: false, appId: null };
  }
  if (env.ADS_LIVE !== '1') return { live: false, appId: TEST_APP_IDS[platform] };
  const prefix = platform === 'android' ? 'ANDROID' : 'IOS';
  const needed: [string, RegExp][] = [
    [`ADMOB_${prefix}_APP_ID`, APP_ID_PATTERN],
    [`VITE_ADMOB_${prefix}_REWARDED`, UNIT_PATTERN],
    [`VITE_ADMOB_${prefix}_INTERSTITIAL`, UNIT_PATTERN],
  ];
  const bad = needed
    .filter(([name, pattern]) => {
      const value = env[name];
      return !value || !pattern.test(value) || value.startsWith(TEST_PUBLISHER);
    })
    .map(([name]) => name);
  if (env.VITE_ADS_LIVE !== '1') bad.push('VITE_ADS_LIVE=1');
  if (bad.length > 0) {
    throw new Error(`A store build needs real AdMob ids; missing or malformed: ${bad.join(', ')}`);
  }
  return { live: true, appId: env[`ADMOB_${prefix}_APP_ID`]! };
}

function replaceOnce(
  text: string,
  find: string | RegExp,
  replacement: string,
  what: string,
): string {
  const found = typeof find === 'string' ? text.includes(find) : find.test(text);
  if (!found) throw new Error(`template changed: ${what} not found`);
  return text.replace(find, replacement);
}

// ---------------------------------------------------------------- Android

/** HTTPS only, and only the system's certificate authorities: no user-installed ones. */
export const NETWORK_SECURITY_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
`;

/**
 * The reminder's status-bar icon: Android draws it as a white silhouette, so a full-colour
 * launcher icon would show as a blank square. An eight-pointed tile star, like the game's.
 */
export const NOTIFICATION_ICON = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFFFF"
        android:pathData="M12,1.5L14.6,5.7L19.4,4.6L18.3,9.4L22.5,12L18.3,14.6L19.4,19.4L14.6,18.3L12,22.5L9.4,18.3L4.6,19.4L5.7,14.6L1.5,12L5.7,9.4L4.6,4.6L9.4,5.7Z M12,8.5A3.5,3.5 0,1 0,12 15.5A3.5,3.5 0,1 0,12 8.5Z"
        android:fillType="evenOdd" />
</vector>
`;

const BACKUP_DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external'];
const excludes = BACKUP_DOMAINS.map(
  (domain) => `        <exclude domain="${domain}" path="." />`,
).join('\n');

/** Nothing leaves the phone in a cloud backup or a transfer to a new device (Android 12+). */
export const DATA_EXTRACTION_RULES = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
${excludes}
    </cloud-backup>
    <device-transfer>
${excludes}
    </device-transfer>
</data-extraction-rules>
`;

export function hardenManifest(xml: string, ads: AdSetup): string {
  if (ads.appId === null) throw new Error('the Android app always carries AdMob');
  let out = replaceOnce(
    xml,
    'android:allowBackup="true"',
    [
      'android:allowBackup="false"',
      'android:fullBackupContent="false"',
      'android:dataExtractionRules="@xml/data_extraction_rules"',
      'android:usesCleartextTraffic="false"',
      'android:networkSecurityConfig="@xml/network_security_config"',
    ].join('\n        '),
    'allowBackup',
  );
  // Reminders use inexact alarms: the exact-alarm permission the plugin asks for is for
  // alarm and calendar apps, and Google Play restricts it for everyone else.
  out = replaceOnce(
    out,
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android">',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools">',
    'manifest root',
  );
  out = replaceOnce(
    out,
    '<uses-permission android:name="android.permission.INTERNET" />',
    [
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />',
      '<uses-permission android:name="android.permission.USE_EXACT_ALARM" tools:node="remove" />',
    ].join('\n    '),
    'INTERNET permission',
  );
  return replaceOnce(
    out,
    /\n(\s*)<\/application>/,
    `
        <!-- AdMob: ${ads.live ? 'the real app' : "Google's test app (test ads only)"}. -->
        <meta-data
            android:name="com.google.android.gms.ads.APPLICATION_ID"
            android:value="${ads.appId}" />
        <meta-data
            android:name="com.google.android.gms.ads.flag.OPTIMIZE_INITIALIZATION"
            android:value="true" />
        <meta-data
            android:name="com.google.android.gms.ads.flag.OPTIMIZE_AD_LOADING"
            android:value="true" />
$1</application>`,
    '</application>',
  );
}

const SIGNING = `    // The upload key comes from the build environment and is never stored in the project.
    // Without one, the release build is signed with the debug key: fine to install for
    // testing, refused by Google Play.
    signingConfigs {
        upload {
            def keystore = System.getenv("ANDROID_KEYSTORE_FILE")
            if (keystore) {
                storeFile file(keystore)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }
    buildTypes {`;

export function hardenGradle(gradle: string, version: { code: number; name: string }): string {
  let out = replaceOnce(gradle, /versionCode \d+/, `versionCode ${version.code}`, 'versionCode');
  out = replaceOnce(out, /versionName "[^"]*"/, `versionName "${version.name}"`, 'versionName');
  out = replaceOnce(out, '    buildTypes {', SIGNING, 'buildTypes');
  return replaceOnce(
    out,
    /release \{\n(\s*)minifyEnabled (true|false)/,
    `release {
$1minifyEnabled true
$1shrinkResources true
$1debuggable false
$1signingConfig System.getenv("ANDROID_KEYSTORE_FILE") ? signingConfigs.upload : signingConfigs.debug`,
    'release build type',
  );
}

// ---------------------------------------------------------------- iOS

/** The locales the game speaks; the tracking prompt is shown in the player's own. */
export const TRACKING_TEXT: Record<string, string> = {
  en: 'Your choice only decides whether the ads you see are picked for you. The game plays the same either way.',
  tr: 'Seçimin yalnızca gördüğün reklamların sana göre seçilip seçilmeyeceğini belirler. Oyun her iki durumda da aynı oynanır.',
  es: 'Tu elección solo decide si los anuncios que ves se eligen para ti. El juego funciona igual en ambos casos.',
  pt: 'Sua escolha só decide se os anúncios que você vê são escolhidos para você. O jogo funciona igual nos dois casos.',
  de: 'Deine Wahl entscheidet nur, ob die Werbung, die du siehst, für dich ausgewählt wird. Das Spiel läuft in beiden Fällen gleich.',
  fr: 'Votre choix décide seulement si les annonces que vous voyez sont choisies pour vous. Le jeu fonctionne de la même façon dans les deux cas.',
  ru: 'Ваш выбор определяет лишь то, будет ли реклама подбираться для вас. Игра в любом случае работает одинаково.',
  ar: 'يحدد اختيارك فقط ما إذا كانت الإعلانات التي تراها مختارة لك. تعمل اللعبة بالطريقة نفسها في الحالتين.',
  it: 'La tua scelta decide solo se gli annunci che vedi vengono scelti per te. Il gioco funziona allo stesso modo in entrambi i casi.',
  ja: 'この選択で変わるのは、表示される広告があなた向けに選ばれるかどうかだけです。どちらを選んでもゲームは同じように遊べます。',
  ko: '이 선택은 보이는 광고가 나에게 맞춰 선택될지 여부만 정해요. 어느 쪽이든 게임은 똑같이 즐길 수 있어요.',
  // Apple names the Simplified Chinese folder zh-Hans.lproj.
  'zh-Hans': '你的选择只决定你看到的广告是否为你挑选。无论哪种选择，游戏玩法都一样。',
  id: 'Pilihanmu hanya menentukan apakah iklan yang kamu lihat dipilih untukmu. Permainan tetap sama dalam kedua pilihan.',
};

/** Google's own SKAdNetwork id, the one AdMob requires at minimum. */
const SKADNETWORK_IDS = ['cstr6suwn9.skadnetwork'];

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Index just past the plist value that starts at `from` (string, true/false, array or dict). */
function valueEnd(xml: string, from: number): number {
  const open = /<(\w+)(\/?)>/y;
  open.lastIndex = xml.slice(from).search(/</) + from;
  const match = open.exec(xml);
  if (!match) throw new Error('plist value expected');
  if (match[2] === '/') return open.lastIndex;
  const tag = match[1]!;
  let depth = 1;
  const any = new RegExp(`<(/?)${tag}>`, 'g');
  any.lastIndex = open.lastIndex;
  for (let next = any.exec(xml); next; next = any.exec(xml)) {
    depth += next[1] === '/' ? -1 : 1;
    if (depth === 0) return any.lastIndex;
  }
  throw new Error(`unclosed <${tag}>`);
}

/** Removes a top-level key and its value, if present. */
export function removePlistKey(xml: string, key: string): string {
  const marker = `<key>${key}</key>`;
  const start = xml.indexOf(marker);
  if (start < 0) return xml;
  const lineStart = xml.lastIndexOf('\n', start);
  const end = valueEnd(xml, start + marker.length);
  return xml.slice(0, lineStart) + xml.slice(end);
}

/** Sets a top-level key, replacing any earlier value. */
export function setPlistKey(xml: string, key: string, value: string): string {
  const out = removePlistKey(xml, key);
  const end = out.lastIndexOf('</dict>');
  if (end < 0) throw new Error('plist root dict not found');
  return `${out.slice(0, end).trimEnd()}\n\t<key>${key}</key>\n\t${value}\n${out.slice(end)}`;
}

const array = (items: string[]): string =>
  `<array>\n${items.map((item) => `\t\t${item}`).join('\n')}\n\t</array>`;

export function hardenInfoPlist(xml: string, ads: AdSetup): string {
  let out = xml;
  // App Transport Security stays at Apple's defaults: HTTPS only, no exceptions.
  out = removePlistKey(out, 'NSAppTransportSecurity');
  if (ads.appId === null) {
    // No ads: nothing for Google's SDK, and no reason to ask to track.
    for (const key of [
      'GADApplicationIdentifier',
      'NSUserTrackingUsageDescription',
      'SKAdNetworkItems',
    ]) {
      out = removePlistKey(out, key);
    }
  } else {
    out = setPlistKey(out, 'GADApplicationIdentifier', `<string>${ads.appId}</string>`);
    out = setPlistKey(
      out,
      'NSUserTrackingUsageDescription',
      `<string>${escapeXml(TRACKING_TEXT.en!)}</string>`,
    );
    out = setPlistKey(
      out,
      'SKAdNetworkItems',
      array(
        SKADNETWORK_IDS.map(
          (id) =>
            `<dict>\n\t\t\t<key>SKAdNetworkIdentifier</key>\n\t\t\t<string>${id}</string>\n\t\t</dict>`,
        ),
      ),
    );
  }
  // Only the system's HTTPS: no export-compliance paperwork needed.
  out = setPlistKey(out, 'ITSAppUsesNonExemptEncryption', '<false/>');
  // iPhone stays upright. iPad turns every way and can share the screen: the page lays the
  // same column out for any window (src/ui/stage.ts). Apple has deprecated opting out of
  // resizing with UIRequiresFullScreen, so the app does not use it.
  out = removePlistKey(out, 'UIRequiresFullScreen');
  out = setPlistKey(
    out,
    'UISupportedInterfaceOrientations',
    array(['<string>UIInterfaceOrientationPortrait</string>']),
  );
  return setPlistKey(
    out,
    'UISupportedInterfaceOrientations~ipad',
    array([
      '<string>UIInterfaceOrientationPortrait</string>',
      '<string>UIInterfaceOrientationPortraitUpsideDown</string>',
      '<string>UIInterfaceOrientationLandscapeLeft</string>',
      '<string>UIInterfaceOrientationLandscapeRight</string>',
    ]),
  );
}

/** Screens at least this wide in their narrow direction are tablets or unfolded foldables. */
export const LARGE_SCREEN_DP = 600;

/**
 * Phones stay upright; tablets and unfolded foldables turn freely, on every Android version
 * (Android 16 and later ignore an orientation lock on large screens anyway, older versions
 * would box the app in). The page lays the same column out for any shape (src/ui/stage.ts).
 * Decided at start and again when a foldable is folded or unfolded.
 */
export function fitOrientation(java: string): string {
  let out = replaceOnce(
    java,
    'import android.os.Bundle;',
    'import android.content.pm.ActivityInfo;\nimport android.content.res.Configuration;\nimport android.os.Bundle;',
    'MainActivity imports',
  );
  out = replaceOnce(
    out,
    /(EdgeToEdge\.enable\(this\);\n)(\s*)\}/,
    `$1$2    fitOrientation(getResources().getConfiguration());\n$2}

$2@Override
$2public void onConfigurationChanged(Configuration config) {
$2    super.onConfigurationChanged(config);
$2    fitOrientation(config);
$2}

$2/** Phones stay upright; tablets and unfolded foldables turn freely. */
$2private void fitOrientation(Configuration config) {
$2    int wanted = config.smallestScreenWidthDp >= ${LARGE_SCREEN_DP}
$2        ? ActivityInfo.SCREEN_ORIENTATION_FULL_USER
$2        : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
$2    if (getRequestedOrientation() != wanted) setRequestedOrientation(wanted);
$2}`,
    'MainActivity onCreate',
  );
  return out;
}

export function infoPlistStrings(locale: string): string {
  const text = TRACKING_TEXT[locale]!.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"NSUserTrackingUsageDescription" = "${text}";\n`;
}

/** Xcode quotes a name with a hyphen in it, like zh-Hans. */
const pbxName = (name: string): string => (/^[\w./]+$/.test(name) ? name : `"${name}"`);

const id = (n: number): string => `D0A5E1C0FFEE${n.toString(16).toUpperCase().padStart(12, '0')}`;

/**
 * Adds a localised InfoPlist.strings (one per locale in TRACKING_TEXT) to the Xcode
 * project, so Apple's tracking prompt speaks the player's language.
 */
export function addInfoPlistStrings(pbxproj: string): string {
  if (pbxproj.includes('InfoPlist.strings')) return pbxproj;
  const locales = Object.keys(TRACKING_TEXT);
  const buildFile = id(1);
  const group = id(2);
  const refs = locales.map((locale, i) => ({ locale, ref: id(16 + i) }));
  let out = replaceOnce(
    pbxproj,
    '/* End PBXBuildFile section */',
    `\t\t${buildFile} /* InfoPlist.strings in Resources */ = {isa = PBXBuildFile; fileRef = ${group} /* InfoPlist.strings */; };\n/* End PBXBuildFile section */`,
    'PBXBuildFile section',
  );
  out = replaceOnce(
    out,
    '/* End PBXFileReference section */',
    refs
      .map(
        ({ locale, ref }) =>
          `\t\t${ref} /* ${locale} */ = {isa = PBXFileReference; lastKnownFileType = text.plist.strings; name = ${pbxName(locale)}; path = ${pbxName(`${locale}.lproj/InfoPlist.strings`)}; sourceTree = "<group>"; };\n`,
      )
      .join('') + '/* End PBXFileReference section */',
    'PBXFileReference section',
  );
  out = replaceOnce(
    out,
    /(\n(\t+)[0-9A-F]{24} \/\* Info\.plist \*\/,)/,
    `$1\n$2${group} /* InfoPlist.strings */,`,
    'Info.plist in the App group',
  );
  out = replaceOnce(
    out,
    /(isa = PBXResourcesBuildPhase;\n\t+buildActionMask = \d+;\n\t+files = \(\n)/,
    `$1\t\t\t\t${buildFile} /* InfoPlist.strings in Resources */,\n`,
    'Resources build phase',
  );
  out = replaceOnce(
    out,
    '/* End PBXVariantGroup section */',
    `\t\t${group} /* InfoPlist.strings */ = {
\t\t\tisa = PBXVariantGroup;
\t\t\tchildren = (
${refs.map(({ locale, ref }) => `\t\t\t\t${ref} /* ${locale} */,`).join('\n')}
\t\t\t);
\t\t\tname = InfoPlist.strings;
\t\t\tsourceTree = "<group>";
\t\t};
/* End PBXVariantGroup section */`,
    'PBXVariantGroup section',
  );
  return replaceOnce(
    out,
    /knownRegions = \(\n((?:\t+"?[\w-]+"?,\n)+)/,
    (() => {
      const known = /knownRegions = \(\n((?:\t+"?[\w-]+"?,\n)+)/.exec(out)?.[1] ?? '';
      const have = new Set(
        known.split('\n').map((line) => line.trim().replace(/,$/, '').replace(/"/g, '')),
      );
      const extra = locales.filter((locale) => !have.has(locale));
      return `knownRegions = (\n$1${extra.map((locale) => `\t\t\t\t${pbxName(locale)},\n`).join('')}`;
    })(),
    'knownRegions',
  );
}

/** Version and build number in the Xcode project. */
export function setXcodeVersion(pbxproj: string, version: { code: number; name: string }): string {
  let out = replaceOnce(
    pbxproj,
    /MARKETING_VERSION = [^;]+;/g,
    `MARKETING_VERSION = ${version.name};`,
    'MARKETING_VERSION',
  );
  out = replaceOnce(
    out,
    /CURRENT_PROJECT_VERSION = [^;]+;/g,
    `CURRENT_PROJECT_VERSION = ${version.code};`,
    'CURRENT_PROJECT_VERSION',
  );
  return out;
}
