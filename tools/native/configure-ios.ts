// Run after `npx cap add ios` (and before `npx cap sync ios`): hardens the generated
// project, sets the AdMob app id and localises the tracking prompt. See nativeConfig.ts.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  addInfoPlistStrings,
  adSetup,
  hardenInfoPlist,
  infoPlistStrings,
  setXcodeVersion,
  TRACKING_TEXT,
} from './nativeConfig';
import { buildVersion } from './version';

const PLIST = 'ios/App/App/Info.plist';
const PROJECT = 'ios/App/App.xcodeproj/project.pbxproj';

const ads = adSetup('ios', process.env);
const version = buildVersion(process.env);
writeFileSync(PLIST, hardenInfoPlist(readFileSync(PLIST, 'utf8'), ads));
writeFileSync(
  PROJECT,
  setXcodeVersion(addInfoPlistStrings(readFileSync(PROJECT, 'utf8')), version),
);
for (const locale of Object.keys(TRACKING_TEXT)) {
  mkdirSync(`ios/App/App/${locale}.lproj`, { recursive: true });
  writeFileSync(`ios/App/App/${locale}.lproj/InfoPlist.strings`, infoPlistStrings(locale));
}
console.log(
  `ios: ${version.name} (${version.code}), ${ads.live ? 'real ads' : 'test ads'}, ATS on`,
);
