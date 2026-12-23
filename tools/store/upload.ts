import { createHash, createPrivateKey, sign, type KeyObject } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { LISTINGS, type Listing } from './listing';
import { CAPTURE_DEVICES, SCENES, STORE_LANGS } from './plan';

/*
 * Fills the App Store page through the App Store Connect API: the English and Turkish
 * texts where a field is still empty, the screenshots for iPhone 6.3", iPhone 6.9" and
 * iPad 13" in both languages, and the newest processed build. It runs on GitHub Actions
 * (.github/workflows/store-page.yml), where the API key lives as a secret.
 *
 * With DRY_RUN=true it only reads and reports what it would change.
 */

const API = 'https://api.appstoreconnect.apple.com';
const BUNDLE_ID = 'com.mozaikustasi.game';
const ART_DIR = process.env.STORE_ART_DIR ?? 'artifacts/store/out';
const DRY_RUN = process.env.DRY_RUN !== 'false';
/** SCREENSHOTS=false leaves the pictures as they are, to only fill texts and choose the build. */
const SCREENSHOTS = process.env.SCREENSHOTS !== 'false';

/** App Store Connect's name for each screenshot slot we fill. */
const DISPLAY_TYPE: Readonly<Record<string, string>> = {
  'iphone-6.3': 'APP_IPHONE_61',
  'iphone-6.9': 'APP_IPHONE_67',
  'ipad-13': 'APP_IPAD_PRO_3GEN_129',
};

/** Version states in which the page can still be edited. */
const EDITABLE = new Set([
  'PREPARE_FOR_SUBMISSION',
  'DEVELOPER_REJECTED',
  'REJECTED',
  'METADATA_REJECTED',
  'INVALID_BINARY',
]);

const report: string[] = [];
const say = (line: string): void => {
  console.log(line);
  report.push(line);
};

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

let key: KeyObject | null = null;
let cached: { token: string; until: number } | null = null;

/** A short-lived token signed with the API key (ES256), renewed before it runs out. */
function token(): string {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.until > now + 60) return cached.token;
  key ??= createPrivateKey(env('ASC_KEY'));
  const part = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');
  const head = part({ alg: 'ES256', kid: env('ASC_KEY_ID'), typ: 'JWT' });
  const body = part({
    iss: env('ASC_ISSUER_ID'),
    iat: now,
    exp: now + 900,
    aud: 'appstoreconnect-v1',
  });
  const signature = sign('sha256', Buffer.from(`${head}.${body}`), {
    key,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');
  cached = { token: `${head}.${body}.${signature}`, until: now + 900 };
  return cached.token;
}

interface Resource {
  readonly id: string;
  readonly type: string;
  readonly attributes: Record<string, unknown>;
}

async function api(method: string, path: string, body?: object): Promise<unknown> {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token()}`,
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${method} ${path} -> ${response.status}: ${text.slice(0, 800)}`);
  }
  return response.status === 204 ? null : response.json();
}

const list = async (path: string): Promise<Resource[]> =>
  ((await api('GET', path)) as { data: Resource[] }).data;
const one = async (path: string): Promise<Resource | null> =>
  ((await api('GET', path)) as { data: Resource | null }).data;
const write = async (method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: object) =>
  (await api(method, path, body)) as { data: Resource } | null;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** Fields that are empty on the page get the listing's text; filled ones are left alone. */
function missing(
  current: Record<string, unknown>,
  wanted: Record<string, string>,
): Record<string, string> {
  return Object.fromEntries(Object.entries(wanted).filter(([name]) => text(current[name]) === ''));
}

async function fillAppInfo(appId: string, listing: Listing): Promise<void> {
  const infos = await list(`/v1/apps/${appId}/appInfos`);
  const info =
    infos.find(
      (i) =>
        EDITABLE.has(text(i.attributes.state)) || EDITABLE.has(text(i.attributes.appStoreState)),
    ) ?? infos[0];
  if (!info) throw new Error('The app has no app information record');
  const locals = await list(`/v1/appInfos/${info.id}/appInfoLocalizations`);
  const local = locals.find((l) => l.attributes.locale === listing.locale);
  const wanted = {
    name: listing.name,
    subtitle: listing.subtitle,
    privacyPolicyUrl: listing.privacyUrl,
  };
  if (!local) {
    say(`- ${listing.locale}: add the language with name, subtitle and privacy policy URL`);
    if (!DRY_RUN) {
      await write('POST', '/v1/appInfoLocalizations', {
        data: {
          type: 'appInfoLocalizations',
          attributes: { locale: listing.locale, ...wanted },
          relationships: { appInfo: { data: { type: 'appInfos', id: info.id } } },
        },
      });
    }
    return;
  }
  const { name, ...rest } = wanted;
  const fill = missing(local.attributes, rest);
  say(
    `- ${listing.locale}: ${Object.keys(fill).length ? `fill ${Object.keys(fill).join(', ')}` : 'subtitle and privacy URL already set'}`,
  );
  if (!DRY_RUN && Object.keys(fill).length) {
    await write('PATCH', `/v1/appInfoLocalizations/${local.id}`, {
      data: { type: 'appInfoLocalizations', id: local.id, attributes: fill },
    });
  }
  // The store name follows the name under the icon (Guideline 2.3.8). It is the one field
  // set even when filled; a name Apple refuses (taken, say) is reported, not fatal.
  const current = text(local.attributes.name);
  if (current === name) return;
  say(`- ${listing.locale}: rename "${current}" to "${name}"`);
  if (DRY_RUN) return;
  try {
    await write('PATCH', `/v1/appInfoLocalizations/${local.id}`, {
      data: { type: 'appInfoLocalizations', id: local.id, attributes: { name } },
    });
  } catch (error) {
    say(`  - Apple refused the name: ${(error as Error).message}`);
  }
}

/** The version's page in this language, created when the language is new. */
async function fillVersion(versionId: string, listing: Listing): Promise<string | null> {
  const locals = await list(`/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations`);
  const local = locals.find((l) => l.attributes.locale === listing.locale);
  const wanted = {
    description: listing.description,
    keywords: listing.keywords,
    promotionalText: listing.promotionalText,
    supportUrl: listing.supportUrl,
    marketingUrl: listing.marketingUrl,
  };
  if (!local) {
    say(
      `- ${listing.locale}: add description, keywords, promotional text, support and marketing URLs`,
    );
    if (DRY_RUN) return null;
    const created = await write('POST', '/v1/appStoreVersionLocalizations', {
      data: {
        type: 'appStoreVersionLocalizations',
        attributes: { locale: listing.locale, ...wanted },
        relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } } },
      },
    });
    return created!.data.id;
  }
  const fill = missing(local.attributes, wanted);
  say(
    `- ${listing.locale}: ${Object.keys(fill).length ? `fill ${Object.keys(fill).join(', ')}` : 'texts already set, left as they are'}`,
  );
  if (!DRY_RUN && Object.keys(fill).length) {
    await write('PATCH', `/v1/appStoreVersionLocalizations/${local.id}`, {
      data: { type: 'appStoreVersionLocalizations', id: local.id, attributes: fill },
    });
  }
  return local.id;
}

interface Shot {
  readonly path: string;
  readonly name: string;
}

/** The pictures for one slot, in order, after checking each one's size. */
async function shotsFor(lang: string, device: (typeof CAPTURE_DEVICES)[number]): Promise<Shot[]> {
  const shots: Shot[] = [];
  for (const [index, scene] of SCENES.entries()) {
    const name = `${String(index + 1).padStart(2, '0')}-${scene.id}.png`;
    const path = join(ART_DIR, 'screenshots', lang, device.id, name);
    if (!existsSync(path)) throw new Error(`Missing ${path}`);
    const { width, height } = await sharp(path).metadata();
    const want = [device.width * device.scale, device.height * device.scale];
    if (width !== want[0] || height !== want[1]) {
      throw new Error(`${path} is ${width}x${height}, the slot needs ${want[0]}x${want[1]}`);
    }
    shots.push({ path, name: `${lang}-${device.id}-${name}` });
  }
  return shots;
}

async function upload(setId: string, shot: Shot): Promise<string> {
  const bytes = readFileSync(shot.path);
  const created = await write('POST', '/v1/appScreenshots', {
    data: {
      type: 'appScreenshots',
      attributes: { fileName: shot.name, fileSize: bytes.length },
      relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: setId } } },
    },
  });
  const id = created!.data.id;
  const operations = created!.data.attributes.uploadOperations as {
    method: string;
    url: string;
    offset: number;
    length: number;
    requestHeaders: { name: string; value: string }[];
  }[];
  for (const operation of operations) {
    const response = await fetch(operation.url, {
      method: operation.method,
      headers: Object.fromEntries(operation.requestHeaders.map((h) => [h.name, h.value])),
      body: bytes.subarray(operation.offset, operation.offset + operation.length),
    });
    if (!response.ok) throw new Error(`Upload of ${shot.name} failed: ${response.status}`);
  }
  await write('PATCH', `/v1/appScreenshots/${id}`, {
    data: {
      type: 'appScreenshots',
      id,
      attributes: {
        uploaded: true,
        sourceFileChecksum: createHash('md5').update(bytes).digest('hex'),
      },
    },
  });
  return id;
}

/** Replaces the screenshots in one slot with ours, in order. */
async function fillScreenshots(
  localId: string | null,
  lang: string,
  locale: string,
): Promise<string[]> {
  const uploaded: string[] = [];
  const sets = localId
    ? await list(`/v1/appStoreVersionLocalizations/${localId}/appScreenshotSets`)
    : [];
  for (const device of CAPTURE_DEVICES) {
    const type = DISPLAY_TYPE[device.id]!;
    const shots = await shotsFor(lang, device);
    let set = sets.find((s) => s.attributes.screenshotDisplayType === type);
    const old = set ? await list(`/v1/appScreenshotSets/${set.id}/appScreenshots`) : [];
    say(
      `- ${locale} ${device.id} (${type}): ${old.length ? `replace ${old.length} screenshot(s) (${old.map((o) => text(o.attributes.fileName)).join(', ')})` : 'empty'} with ${shots.length}`,
    );
    if (DRY_RUN || !localId) continue;
    if (!set) {
      set = (await write('POST', '/v1/appScreenshotSets', {
        data: {
          type: 'appScreenshotSets',
          attributes: { screenshotDisplayType: type },
          relationships: {
            appStoreVersionLocalization: {
              data: { type: 'appStoreVersionLocalizations', id: localId },
            },
          },
        },
      }))!.data;
    }
    for (const shot of old) await write('DELETE', `/v1/appScreenshots/${shot.id}`);
    const ids: string[] = [];
    for (const shot of shots) ids.push(await upload(set.id, shot));
    await write('PATCH', `/v1/appScreenshotSets/${set.id}/relationships/appScreenshots`, {
      data: ids.map((id) => ({ type: 'appScreenshots', id })),
    });
    uploaded.push(...ids);
  }
  return uploaded;
}

/** Waits until Apple has checked every uploaded picture, and reports any it refused. */
async function waitForProcessing(ids: readonly string[]): Promise<void> {
  const pending = new Set(ids);
  const failed: string[] = [];
  const deadline = Date.now() + 10 * 60_000;
  while (pending.size && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    for (const id of [...pending]) {
      const shot = await one(`/v1/appScreenshots/${id}`);
      const state = (shot?.attributes.assetDeliveryState ?? {}) as {
        state?: string;
        errors?: { description?: string }[];
      };
      if (state.state === 'COMPLETE') pending.delete(id);
      if (state.state === 'FAILED') {
        pending.delete(id);
        failed.push(
          `${text(shot?.attributes.fileName)}: ${(state.errors ?? []).map((e) => e.description).join('; ')}`,
        );
      }
    }
  }
  if (failed.length)
    throw new Error(`Apple refused ${failed.length} picture(s):\n${failed.join('\n')}`);
  say(
    pending.size
      ? `- ${ids.length - pending.size} of ${ids.length} pictures processed; the rest are still being processed by Apple`
      : `- all ${ids.length} pictures processed by Apple`,
  );
}

async function attachBuild(appId: string, versionId: string, versionString: string): Promise<void> {
  const builds = await list(
    `/v1/builds?filter[app]=${appId}&filter[preReleaseVersion.version]=${encodeURIComponent(versionString)}&filter[processingState]=VALID&filter[expired]=false&sort=-uploadedDate&limit=5`,
  );
  const newest = builds[0];
  const current = await one(`/v1/appStoreVersions/${versionId}/build`);
  const label = (build: Resource | null | undefined): string =>
    build ? `${versionString} (${text(build.attributes.version)})` : 'none';
  if (!newest) {
    say(`- build: none processed yet for ${versionString}; current: ${label(current)}`);
    return;
  }
  if (current?.id === newest.id) {
    say(`- build: ${label(newest)} already chosen`);
    return;
  }
  say(`- build: choose ${label(newest)} (now: ${label(current)})`);
  if (!DRY_RUN) {
    await write('PATCH', `/v1/appStoreVersions/${versionId}/relationships/build`, {
      data: { type: 'builds', id: newest.id },
    });
  }
}

async function main(): Promise<void> {
  say(DRY_RUN ? '## App Store page: dry run, nothing changed' : '## App Store page: updated');
  const app = (await list(`/v1/apps?filter[bundleId]=${BUNDLE_ID}`))[0];
  if (!app) throw new Error(`No app with bundle id ${BUNDLE_ID}`);
  const versions = await list(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=20`);
  const version = versions.find(
    (v) =>
      EDITABLE.has(text(v.attributes.appVersionState)) ||
      EDITABLE.has(text(v.attributes.appStoreState)),
  );
  if (!version) {
    throw new Error(
      `No iOS version can be edited now (${versions.map((v) => `${text(v.attributes.versionString)}: ${text(v.attributes.appStoreState)}`).join(', ')})`,
    );
  }
  const versionString = text(version.attributes.versionString);
  say(`App: ${text(app.attributes.name)}, version ${versionString}`);
  say('');
  say('### Texts');
  for (const listing of LISTINGS) await fillAppInfo(app.id, listing);
  const localIds = new Map<string, string | null>();
  for (const listing of LISTINGS)
    localIds.set(listing.locale, await fillVersion(version.id, listing));
  say('');
  say('### Screenshots');
  const uploaded: string[] = [];
  if (!SCREENSHOTS) say('- left as they are (screenshots not asked for)');
  for (const lang of SCREENSHOTS ? STORE_LANGS : []) {
    const listing = LISTINGS.find((l) => l.locale.startsWith(lang.code))!;
    uploaded.push(
      ...(await fillScreenshots(localIds.get(listing.locale) ?? null, lang.code, listing.locale)),
    );
  }
  if (uploaded.length) await waitForProcessing(uploaded);
  say('');
  say('### Build');
  await attachBuild(app.id, version.id, versionString);
}

try {
  await main();
} finally {
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report.join('\n')}\n`);
}
