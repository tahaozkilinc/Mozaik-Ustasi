// Run after `npx cap add android` (and before `npx cap sync android`): hardens the generated
// project and sets the AdMob app id. See tools/native/nativeConfig.ts.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  adSetup,
  DATA_EXTRACTION_RULES,
  fitOrientation,
  hardenGradle,
  hardenManifest,
  NETWORK_SECURITY_CONFIG,
  NOTIFICATION_ICON,
} from './nativeConfig';
import { buildVersion } from './version';

const MANIFEST = 'android/app/src/main/AndroidManifest.xml';
const ACTIVITY = 'android/app/src/main/java/com/mozaikustasi/game/MainActivity.java';
const GRADLE = 'android/app/build.gradle';
const XML = 'android/app/src/main/res/xml';
const DRAWABLE = 'android/app/src/main/res/drawable';

const ads = adSetup('android', process.env);
const version = buildVersion(process.env);
writeFileSync(MANIFEST, hardenManifest(readFileSync(MANIFEST, 'utf8'), ads));
writeFileSync(GRADLE, hardenGradle(readFileSync(GRADLE, 'utf8'), version));
writeFileSync(ACTIVITY, fitOrientation(readFileSync(ACTIVITY, 'utf8')));
mkdirSync(XML, { recursive: true });
writeFileSync(`${XML}/network_security_config.xml`, NETWORK_SECURITY_CONFIG);
writeFileSync(`${XML}/data_extraction_rules.xml`, DATA_EXTRACTION_RULES);
mkdirSync(DRAWABLE, { recursive: true });
writeFileSync(`${DRAWABLE}/ic_stat_mosaic.xml`, NOTIFICATION_ICON);
console.log(
  `android: ${version.name} (${version.code}), ${ads.live ? 'real ads' : 'test ads'}, backups off, HTTPS only, phones portrait`,
);
