import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  AD_PLUGIN,
  addInfoPlistStrings,
  adSetup,
  DATA_EXTRACTION_RULES,
  fitOrientation,
  hardenGradle,
  hardenInfoPlist,
  hardenManifest,
  infoPlistStrings,
  LARGE_SCREEN_DP,
  NETWORK_SECURITY_CONFIG,
  removePlistKey,
  setPlistKey,
  setXcodeVersion,
  TEST_APP_IDS,
  TRACKING_TEXT,
} from './nativeConfig';

const ASSETS = 'node_modules/@capacitor/cli/assets';

/** Reads a file from the templates `npx cap add` copies, so a Capacitor upgrade is caught here. */
function template(archive: string, path: string): string {
  return execFileSync('tar', ['-xOzf', `${ASSETS}/${archive}`, path], { encoding: 'utf8' });
}

const LIVE = {
  ADS_LIVE: '1',
  VITE_ADS_LIVE: '1',
  ADMOB_ANDROID_APP_ID: 'ca-app-pub-1234567890123456~1234567890',
  VITE_ADMOB_ANDROID_REWARDED: 'ca-app-pub-1234567890123456/1111111111',
  VITE_ADMOB_ANDROID_INTERSTITIAL: 'ca-app-pub-1234567890123456/2222222222',
};

describe('ad setup for native builds', () => {
  it("uses Google's test app unless the build is a store build", () => {
    expect(adSetup('android', {})).toEqual({ live: false, appId: TEST_APP_IDS.android });
    expect(adSetup('android', { ...LIVE, ADS_LIVE: undefined }).live).toBe(false);
  });

  it('takes the real ids for a complete store build', () => {
    expect(adSetup('android', LIVE)).toEqual({ live: true, appId: LIVE.ADMOB_ANDROID_APP_ID });
  });

  it('stops a store build that lacks a real id, naming what is missing', () => {
    expect(() => adSetup('android', { ...LIVE, VITE_ADMOB_ANDROID_REWARDED: undefined })).toThrow(
      /VITE_ADMOB_ANDROID_REWARDED/,
    );
    expect(() =>
      adSetup('android', { ...LIVE, ADMOB_ANDROID_APP_ID: TEST_APP_IDS.android }),
    ).toThrow(/ADMOB_ANDROID_APP_ID/);
    expect(() => adSetup('ios', LIVE)).toThrow(/ADMOB_IOS_APP_ID.*VITE_ADMOB_IOS_REWARDED/);
    expect(() => adSetup('android', { ...LIVE, VITE_ADS_LIVE: undefined })).toThrow(
      /VITE_ADS_LIVE/,
    );
  });

  it('builds an iOS app with no ads at all only when the game is told too', () => {
    const off = { ADS_OFF: '1', VITE_ADS_OFF: '1' };
    expect(adSetup('ios', off)).toEqual({ live: false, appId: null });
    expect(() => adSetup('ios', { ADS_OFF: '1' })).toThrow(/VITE_ADS_OFF/);
    expect(() => adSetup('ios', { ...off, ADS_LIVE: '1' })).toThrow(/cannot both/);
    expect(() => adSetup('android', off)).toThrow(/only supported for iOS/);
  });

  it('leaves only the AdMob plugin out of an iOS app without ads', async () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
      dependencies: Record<string, string>;
    };
    const plugins = Object.keys(pkg.dependencies).filter(
      (name) => name.startsWith('@capacitor-community/') || /^@capacitor\/(?!core$)/.test(name),
    );
    expect(plugins).toContain(AD_PLUGIN);
    const { PLUGINS_WITHOUT_ADS } = await import('../../capacitor.config');
    expect([...PLUGINS_WITHOUT_ADS].sort()).toEqual(plugins.filter((p) => p !== AD_PLUGIN).sort());
  });

  it('lists every plugin for the iOS project only when ads are off', async () => {
    vi.resetModules();
    vi.stubEnv('ADS_OFF', '1');
    const off = (await import('../../capacitor.config')).default;
    vi.unstubAllEnvs();
    vi.resetModules();
    const on = (await import('../../capacitor.config')).default;
    expect(off.ios?.includePlugins).toEqual(
      (await import('../../capacitor.config')).PLUGINS_WITHOUT_ADS,
    );
    expect(on.ios?.includePlugins).toBeUndefined();
    expect(on.android?.includePlugins).toBeUndefined();
  });
});

describe('Android hardening', () => {
  const manifest = hardenManifest(
    template('android-template.tar.gz', 'app/src/main/AndroidManifest.xml'),
    adSetup('android', {}),
  );
  const gradle = hardenGradle(template('android-template.tar.gz', 'app/build.gradle'), {
    code: 42,
    name: '1.2.3',
  });

  it('turns off backups and plain HTTP and sets the AdMob app', () => {
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).not.toContain('android:allowBackup="true"');
    expect(manifest).toContain('android:dataExtractionRules="@xml/data_extraction_rules"');
    expect(manifest).toContain('android:usesCleartextTraffic="false"');
    expect(manifest).toContain('android:networkSecurityConfig="@xml/network_security_config"');
    // Orientation is decided in MainActivity: a manifest lock would box tablets in.
    expect(manifest).not.toContain('screenOrientation');
    expect(manifest).toMatch(
      new RegExp(`APPLICATION_ID"\\s+android:value="${TEST_APP_IDS.android.replace('~', '~')}"`),
    );
    expect(manifest.indexOf('APPLICATION_ID')).toBeLessThan(manifest.indexOf('</application>'));
  });

  it('strips the exact-alarm permissions the reminder plugin would merge in', () => {
    expect(manifest).toContain('xmlns:tools="http://schemas.android.com/tools"');
    expect(manifest).toMatch(/SCHEDULE_EXACT_ALARM" tools:node="remove"/);
    expect(manifest).toMatch(/USE_EXACT_ALARM" tools:node="remove"/);
  });

  it('trusts only system certificates and backs nothing up', () => {
    expect(NETWORK_SECURITY_CONFIG).toContain('cleartextTrafficPermitted="false"');
    expect(NETWORK_SECURITY_CONFIG).toContain('<certificates src="system" />');
    expect(NETWORK_SECURITY_CONFIG).not.toContain('src="user"');
    for (const part of ['cloud-backup', 'device-transfer']) {
      const section = new RegExp(`<${part}>([\\s\\S]*?)</${part}>`).exec(
        DATA_EXTRACTION_RULES,
      )?.[1];
      expect(section).toContain('<exclude domain="root" path="." />');
    }
  });

  it('shrinks and signs the release build from the environment only', () => {
    expect(gradle).toContain('versionCode 42');
    expect(gradle).toContain('versionName "1.2.3"');
    expect(gradle).toMatch(
      /release \{\s+minifyEnabled true\s+shrinkResources true\s+debuggable false/,
    );
    expect(gradle).toContain('System.getenv("ANDROID_KEYSTORE_PASSWORD")');
    expect(gradle).not.toMatch(/storePassword\s+["']/);
  });

  it('refuses a template it does not recognise', () => {
    expect(() => hardenManifest('<manifest/>', adSetup('android', {}))).toThrow(/template changed/);
  });
});

describe('iOS hardening', () => {
  it('keeps phones upright and lets tablets and unfolded foldables turn', () => {
    const activity = fitOrientation(
      template(
        'android-template.tar.gz',
        'app/src/main/java/com/getcapacitor/myapp/MainActivity.java',
      ),
    );
    expect(activity).toContain('import android.content.res.Configuration;');
    expect(activity).toMatch(
      /EdgeToEdge\.enable\(this\);\s+fitOrientation\(getResources\(\)\.getConfiguration\(\)\);/,
    );
    expect(activity).toContain('public void onConfigurationChanged(Configuration config)');
    expect(activity).toContain(`config.smallestScreenWidthDp >= ${LARGE_SCREEN_DP}`);
    expect(activity).toContain('ActivityInfo.SCREEN_ORIENTATION_PORTRAIT');
    expect(activity).toContain('ActivityInfo.SCREEN_ORIENTATION_FULL_USER');
    expect(activity.trimEnd().endsWith('}\n}')).toBe(true);
  });

  const plistSource = template('ios-spm-template.tar.gz', 'App/App/Info.plist');
  const plist = hardenInfoPlist(plistSource, adSetup('ios', {}));
  const project = addInfoPlistStrings(
    template('ios-spm-template.tar.gz', 'App/App.xcodeproj/project.pbxproj'),
  );

  it('sets the AdMob app, the tracking prompt and portrait only, with no ATS exceptions', () => {
    expect(plist).toContain(
      `<key>GADApplicationIdentifier</key>\n\t<string>${TEST_APP_IDS.ios}</string>`,
    );
    expect(plist).toContain('<key>NSUserTrackingUsageDescription</key>');
    expect(plist).toContain('<string>cstr6suwn9.skadnetwork</string>');
    expect(plist).toContain('<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>');
    expect(plist).not.toContain('NSAppTransportSecurity');
    const phone = plist
      .split('<key>UISupportedInterfaceOrientations</key>')[1]!
      .split('</array>')[0]!;
    expect(phone).toContain('UIInterfaceOrientationPortrait');
    expect(phone).not.toContain('Landscape');
    const pad = plist
      .split('<key>UISupportedInterfaceOrientations~ipad</key>')[1]!
      .split('</array>')[0]!;
    for (const way of ['Portrait', 'PortraitUpsideDown', 'LandscapeLeft', 'LandscapeRight']) {
      expect(pad).toContain(`<string>UIInterfaceOrientation${way}</string>`);
    }
    expect(plist).not.toContain('UIRequiresFullScreen');
    expect(plist.match(/<key>UISupportedInterfaceOrientations<\/key>/g)).toHaveLength(1);
    expect(plist.trimEnd().endsWith('</dict>\n</plist>')).toBe(true);
  });

  it('asks for neither Google nor tracking in an app without ads', () => {
    const bare = hardenInfoPlist(plistSource, adSetup('ios', { ADS_OFF: '1', VITE_ADS_OFF: '1' }));
    expect(bare).not.toContain('GADApplicationIdentifier');
    expect(bare).not.toContain('NSUserTrackingUsageDescription');
    expect(bare).not.toContain('SKAdNetwork');
    expect(bare).toContain('<key>ITSAppUsesNonExemptEncryption</key>');
    expect(bare).toContain('UIInterfaceOrientationLandscapeLeft');
    // Run again over its own output: still nothing for ads.
    expect(hardenInfoPlist(bare, adSetup('ios', { ADS_OFF: '1', VITE_ADS_OFF: '1' }))).toBe(bare);
    expect(() =>
      hardenManifest(template('android-template.tar.gz', 'app/src/main/AndroidManifest.xml'), {
        live: false,
        appId: null,
      }),
    ).toThrow(/always carries AdMob/);
  });

  it('replaces keys in place, nested values included', () => {
    const withAts = setPlistKey(
      plistSource,
      'NSAppTransportSecurity',
      '<dict>\n\t\t<key>NSAllowsArbitraryLoads</key>\n\t\t<true/>\n\t</dict>',
    );
    expect(withAts).toContain('NSAllowsArbitraryLoads');
    const cleaned = removePlistKey(withAts, 'NSAppTransportSecurity');
    expect(cleaned).not.toContain('NSAllowsArbitraryLoads');
    expect(cleaned).toContain('<key>UIViewControllerBasedStatusBarAppearance</key>');
    expect(hardenInfoPlist(plist, adSetup('ios', {}))).toBe(plist);
  });

  it('adds one localised InfoPlist.strings per language to the Xcode project', () => {
    const locales = Object.keys(TRACKING_TEXT);
    expect(locales).toHaveLength(13);
    for (const locale of locales) {
      const path = `${locale}.lproj/InfoPlist.strings`;
      expect(project).toContain(`path = ${locale.includes('-') ? `"${path}"` : path};`);
    }
    expect(project).toMatch(/knownRegions = \([^)]*"zh-Hans",/);
    expect(project).toContain('/* InfoPlist.strings in Resources */,');
    expect(project).toMatch(/knownRegions = \([^)]*\btr,[^)]*\bar,/);
    expect(addInfoPlistStrings(project)).toBe(project);
    expect(setXcodeVersion(project, { code: 7, name: '2.0.0' })).toMatch(
      /MARKETING_VERSION = 2\.0\.0;[\s\S]*CURRENT_PROJECT_VERSION = 7;/,
    );
  });

  it('writes valid strings entries in every language', () => {
    for (const locale of Object.keys(TRACKING_TEXT)) {
      expect(infoPlistStrings(locale)).toMatch(/^"NSUserTrackingUsageDescription" = ".+";\n$/);
    }
  });
});
