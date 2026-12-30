import { createHash, createPrivateKey, sign, type KeyObject } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { LISTINGS, REVIEW_NOTES, type Listing } from './listing';
import { CAPTURE_DEVICES, SCENES, STORE_LANGS } from './plan';

/*
 * Fills the App Store page through the App Store Connect API: the English and Turkish
 * texts where a field is still empty (every text that differs with REPLACE_TEXTS=true), the
 * support and privacy links, the category, the copyright line, the content rights answer,
 * the review details (no sign-in needed, the review notes), the screenshots for iPhone 6.3",
 * iPhone 6.9" and iPad 13" in both languages, and the newest processed build. It runs on
 * GitHub Actions (.github/workflows/store-page.yml), where the API key lives as a secret.
 * App Privacy has no API, so the run only reminds of it.
 *
 * The run's log is public (the repository is), so it never prints the account holder's
 * name or the review contact details.
 *
 * With DRY_RUN=true it only reads and reports what it would change.
 */

const API = 'https://api.appstoreconnect.apple.com';
const BUNDLE_ID = 'com.mozaikustasi.game';
const ART_DIR = process.env.STORE_ART_DIR ?? 'artifacts/store/out';
const DRY_RUN = process.env.DRY_RUN !== 'false';
/** After filling the page, send the version to App Review (only when its build is attached). */
const SUBMIT = process.env.SUBMIT === 'true';
/** SCREENSHOTS=false leaves the pictures as they are, to only fill texts and choose the build. */
const SCREENSHOTS = process.env.SCREENSHOTS !== 'false';
/** REPLACE_TEXTS=true writes every text that differs from the listing, not only empty ones. */
const REPLACE = process.env.REPLACE_TEXTS === 'true';
/** CREATIVE=false leaves the product page header and the search results picture alone. */
const CREATIVE = process.env.CREATIVE !== 'false';

/**
 * The header and search results pictures, placed through the App Asset Library. Each is
 * named after its content, so a run sees whether the one on the page is already this one.
 */
const CREATIVE_ASSETS = [
  {
    placementType: 'PRODUCT_PAGE_HEADER_ASSET',
    label: 'header',
    file: (lang: string) => join('header', lang, 'header-3840x1646.png'),
    size: [3840, 1646],
  },
  {
    placementType: 'APP_STORE_SEARCH_RESULTS_ASSET',
    label: 'search results picture',
    file: (lang: string) => join('search', lang, 'search-3840x2560.png'),
    size: [3840, 2560],
  },
] as const;
const CREATIVE_GROUP = 'DEFAULT_PROFILE';
const READY = new Set(['PREPARE_FOR_SUBMISSION', 'COMPLETE', 'APPROVED']);

/** Games, with Puzzle and Casual as its two subcategories; Entertainment second. */
const CATEGORIES: Readonly<Record<string, string>> = {
  primaryCategory: 'GAMES',
  primarySubcategoryOne: 'GAMES_PUZZLE',
  primarySubcategoryTwo: 'GAMES_CASUAL',
  secondaryCategory: 'ENTERTAINMENT',
};

/** Links: kept pointing where the listing says even when filled, as pages can move. */
const LINKS = new Set(['supportUrl', 'marketingUrl', 'privacyPolicyUrl']);

/** App Store Connect's name for each screenshot slot we fill. */
const DISPLAY_TYPE: Readonly<Record<string, string>> = {
  'iphone-6.3': 'APP_IPHONE_61',
  'iphone-6.9': 'APP_IPHONE_67',
  'ipad-13': 'APP_IPAD_PRO_3GEN_129',
};

/** Version states after which a new version can be opened. */
const DONE = new Set([
  'READY_FOR_SALE',
  'READY_FOR_DISTRIBUTION',
  'PENDING_DEVELOPER_RELEASE',
  'PENDING_APPLE_RELEASE',
  'REMOVED_FROM_SALE',
  'DEVELOPER_REMOVED_FROM_SALE',
  'REPLACED_WITH_NEW_VERSION',
]);

/** The app's version from package.json, e.g. 1.0.1. */
const APP_VERSION = (
  JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

/** "1.0.0" and "1.0" name the same version in App Store Connect. */
function shortVersion(v: string): string {
  return v.replace(/(\.0)+$/, '') || '0';
}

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

/**
 * What to write: fields still empty on the page get the listing's text, and so does every
 * link, and with REPLACE_TEXTS every field that differs. An empty listing value clears the
 * field (null).
 */
function changes(
  current: Record<string, unknown>,
  wanted: Record<string, string>,
): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const [name, value] of Object.entries(wanted)) {
    const now = text(current[name]);
    if (now === value.trim()) continue;
    if (now === '' || REPLACE || LINKS.has(name)) out[name] = value === '' ? null : value;
  }
  return out;
}

/** The listing's fields without the empty ones, for a record made from scratch. */
const filled = (wanted: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(wanted).filter(([, value]) => value !== ''));

const fieldList = (fields: Record<string, unknown>): string => Object.keys(fields).join(', ');

/** The app information record that can still be edited. */
async function editableAppInfo(appId: string): Promise<Resource> {
  const infos = await list(`/v1/apps/${appId}/appInfos`);
  const info =
    infos.find(
      (i) =>
        EDITABLE.has(text(i.attributes.state)) || EDITABLE.has(text(i.attributes.appStoreState)),
    ) ?? infos[0];
  if (!info) throw new Error('The app has no app information record');
  return info;
}

async function fillAppInfo(info: Resource, listing: Listing): Promise<void> {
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
          attributes: { locale: listing.locale, ...filled(wanted) },
          relationships: { appInfo: { data: { type: 'appInfos', id: info.id } } },
        },
      });
    }
    return;
  }
  const { name, ...rest } = wanted;
  const fill = changes(local.attributes, rest);
  say(
    `- ${listing.locale}: ${Object.keys(fill).length ? `set ${fieldList(fill)}` : 'subtitle and privacy URL already set'}`,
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
async function fillVersion(
  versionId: string,
  listing: Listing,
  update: boolean,
): Promise<string | null> {
  const locals = await list(`/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations`);
  const local = locals.find((l) => l.attributes.locale === listing.locale);
  const wanted = {
    description: listing.description,
    keywords: listing.keywords,
    promotionalText: listing.promotionalText,
    supportUrl: listing.supportUrl,
    marketingUrl: listing.marketingUrl,
    // Apple refuses "What's New" on an app's first version and asks for it on every other.
    ...(update ? { whatsNew: listing.whatsNew } : {}),
  };
  if (!local) {
    say(
      `- ${listing.locale}: add description, keywords, promotional text, support and marketing URLs`,
    );
    if (DRY_RUN) return null;
    const created = await write('POST', '/v1/appStoreVersionLocalizations', {
      data: {
        type: 'appStoreVersionLocalizations',
        attributes: { locale: listing.locale, ...filled(wanted) },
        relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } } },
      },
    });
    return created!.data.id;
  }
  const fill = changes(local.attributes, wanted);
  say(
    `- ${listing.locale}: ${Object.keys(fill).length ? `set ${fieldList(fill)}` : 'texts and links as the listing has them'}`,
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

/** Sends a file's bytes to the upload addresses Apple handed out, part by part. */
async function sendParts(operations: unknown, bytes: Buffer, name: string): Promise<void> {
  for (const operation of operations as {
    method: string;
    url: string;
    offset: number;
    length: number;
    requestHeaders: { name: string; value: string }[];
  }[]) {
    const response = await fetch(operation.url, {
      method: operation.method,
      headers: Object.fromEntries(operation.requestHeaders.map((h) => [h.name, h.value])),
      body: new Uint8Array(bytes.subarray(operation.offset, operation.offset + operation.length)),
    });
    if (!response.ok) throw new Error(`Upload of ${name} failed: ${response.status}`);
  }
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
  await sendParts(created!.data.attributes.uploadOperations, bytes, shot.name);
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

/** Games > Puzzle and Casual, unless a category has already been chosen. */
async function fillCategories(info: Resource): Promise<void> {
  const current = (await api('GET', `/v1/appInfos/${info.id}/relationships/primaryCategory`)) as {
    data: { id: string } | null;
  };
  if (current.data) {
    say(`- category: ${current.data.id} already chosen, left as it is`);
    return;
  }
  say('- category: Games, with Puzzle and Casual; Entertainment second');
  if (DRY_RUN) return;
  await write('PATCH', `/v1/appInfos/${info.id}`, {
    data: {
      type: 'appInfos',
      id: info.id,
      relationships: Object.fromEntries(
        Object.entries(CATEGORIES).map(([name, id]) => [
          name,
          { data: { type: 'appCategories', id } },
        ]),
      ),
    },
  });
}

/** The art, music and mosaics are the game's own: no third-party content. */
async function fillContentRights(app: Resource): Promise<void> {
  const current = text(app.attributes.contentRightsDeclaration);
  if (current) {
    say(`- content rights: ${current}, left as it is`);
    return;
  }
  say('- content rights: the app uses no third-party content');
  if (DRY_RUN) return;
  await write('PATCH', `/v1/apps/${app.id}`, {
    data: {
      type: 'apps',
      id: app.id,
      attributes: { contentRightsDeclaration: 'DOES_NOT_USE_THIRD_PARTY_CONTENT' },
    },
  });
}

/**
 * Whose name the copyright line carries: the COPYRIGHT_HOLDER repository variable if set,
 * else the developer account's holder as Apple has the name.
 */
async function copyrightHolder(): Promise<string | null> {
  const chosen = text(process.env.COPYRIGHT_HOLDER);
  if (chosen) return chosen;
  try {
    const user = (await list('/v1/users?filter[roles]=ACCOUNT_HOLDER&limit=1'))[0];
    const name = user
      ? `${text(user.attributes.firstName)} ${text(user.attributes.lastName)}`.trim()
      : '';
    return name || null;
  } catch (error) {
    say(`  - the account holder could not be read (${(error as Error).message.slice(0, 120)})`);
    return null;
  }
}

/** "<year> <holder>", as Apple asks, unless a copyright line is already there. */
async function fillCopyright(version: Resource): Promise<void> {
  if (text(version.attributes.copyright)) {
    say('- copyright: already set, left as it is');
    return;
  }
  const holder = await copyrightHolder();
  if (!holder) {
    say(
      '- copyright: still empty; add a repository variable COPYRIGHT_HOLDER with the name to print',
    );
    return;
  }
  say("- copyright: this year and the account holder's name");
  if (DRY_RUN) return;
  await write('PATCH', `/v1/appStoreVersions/${version.id}`, {
    data: {
      type: 'appStoreVersions',
      id: version.id,
      attributes: { copyright: `${new Date().getUTCFullYear()} ${holder}` },
    },
  });
}

const CONTACT = ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail'] as const;

/** No sign-in needed (the game has no account), and the review notes. */
async function fillReviewDetail(versionId: string): Promise<void> {
  let detail: Resource | null = null;
  try {
    detail = await one(`/v1/appStoreVersions/${versionId}/appStoreReviewDetail`);
  } catch (error) {
    if (!/-> 404/.test((error as Error).message)) throw error;
  }
  const attributes: Record<string, unknown> = {};
  if (detail?.attributes.demoAccountRequired !== false) attributes.demoAccountRequired = false;
  // The notes answer App Review's questions, so they are kept in step with the listing.
  if (text(detail?.attributes.notes) !== REVIEW_NOTES) attributes.notes = REVIEW_NOTES;
  const contactMissing = CONTACT.filter((field) => !text(detail?.attributes[field]));
  say(
    `- review details: ${Object.keys(attributes).length ? `set ${fieldList(attributes).replace('demoAccountRequired', 'sign-in not required')}` : 'sign-in not required and notes already set'}`,
  );
  say(
    contactMissing.length
      ? `- review contact: ${contactMissing.join(', ')} still empty (only the developer can add these)`
      : '- review contact: filled',
  );
  if (DRY_RUN || !Object.keys(attributes).length) return;
  if (detail) {
    await write('PATCH', `/v1/appStoreReviewDetails/${detail.id}`, {
      data: { type: 'appStoreReviewDetails', id: detail.id, attributes },
    });
  } else {
    await write('POST', '/v1/appStoreReviewDetails', {
      data: {
        type: 'appStoreReviewDetails',
        attributes,
        relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } } },
      },
    });
  }
}

interface Included extends Resource {
  readonly relationships?: Record<string, { data?: { id: string; type: string } | null }>;
}

/** The header and search pictures in this language, replaced when they differ from ours. */
async function fillCreative(
  libraryId: string,
  localId: string | null,
  lang: string,
  locale: string,
): Promise<void> {
  for (const asset of CREATIVE_ASSETS) {
    const path = join(ART_DIR, asset.file(lang));
    if (!existsSync(path)) throw new Error(`Missing ${path}`);
    const bytes = readFileSync(path);
    const { width, height } = await sharp(path).metadata();
    if (width !== asset.size[0] || height !== asset.size[1]) {
      throw new Error(`${path} is ${width}x${height}, Apple needs ${asset.size.join('x')}`);
    }
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    const referenceName = `mozaik-master-${lang}-${asset.label.split(' ')[0]}-${hash}`;
    const current: { id: string; image: string }[] = [];
    if (localId) {
      const found = (await api(
        'GET',
        `/v1/appStoreVersionLocalizations/${localId}/placements?filter[placementType]=${asset.placementType}&include=image&limit=20`,
      )) as { data: Included[]; included?: Resource[] };
      for (const placement of found.data) {
        const imageId = placement.relationships?.image?.data?.id;
        const image = found.included?.find((i) => i.id === imageId);
        current.push({ id: placement.id, image: text(image?.attributes.referenceName) });
      }
    }
    if (current.length === 1 && current[0]!.image === referenceName) {
      say(`- ${locale}: ${asset.label} already this one`);
      continue;
    }
    say(
      `- ${locale}: ${current.length ? `replace the ${asset.label} on the page (${current.map((c) => c.image || 'unnamed').join(', ')})` : `add the ${asset.label}`} with ${asset.file(lang)}`,
    );
    if (DRY_RUN || !localId) continue;
    for (const placement of current) {
      await write('DELETE', `/v1/appAssetLibraryPlacements/${placement.id}`);
    }
    const reserved = await write('POST', '/v1/appAssetLibraryImages', {
      data: {
        type: 'appAssetLibraryImages',
        attributes: {
          fileName: `${referenceName}.png`,
          fileSize: bytes.length,
          category: 'CREATIVE_ASSETS',
          referenceName,
        },
        relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: libraryId } } },
      },
    });
    const imageId = reserved!.data.id;
    await sendParts(reserved!.data.attributes.uploadOperations, bytes, referenceName);
    await write('PATCH', `/v1/appAssetLibraryImages/${imageId}`, {
      data: { type: 'appAssetLibraryImages', id: imageId, attributes: { uploaded: true } },
    });
    let state = '';
    for (let i = 0; i < 90; i++) {
      const image = await one(`/v1/appAssetLibraryImages/${imageId}`);
      state = text(image?.attributes.state);
      if (READY.has(state)) break;
      if (state === 'FAILED') {
        throw new Error(
          `Apple refused ${asset.file(lang)}: ${JSON.stringify(image?.attributes.stateDetails)}`,
        );
      }
      await new Promise((done) => setTimeout(done, 5000));
    }
    if (!READY.has(state)) throw new Error(`${asset.file(lang)} still ${state} after 7 minutes`);
    await write('POST', '/v1/appAssetLibraryPlacements', {
      data: {
        type: 'appAssetLibraryPlacements',
        attributes: { placementType: asset.placementType, placementGroup: CREATIVE_GROUP },
        relationships: {
          image: { data: { type: 'appAssetLibraryImages', id: imageId } },
          appStoreVersionLocalization: {
            data: { type: 'appStoreVersionLocalizations', id: localId },
          },
        },
      },
    });
    say(`  - placed (${state})`);
  }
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

const short = (value: unknown, max = 70): string => {
  const t = text(value).replace(/\s+/g, ' ');
  return t.length > max ? `${t.slice(0, max)}...` : t || '(empty)';
};

/** What the page holds now, language by language, so a wrong or missing piece shows up. */
/** Where the app is on sale and at what price; read only. */
async function inspectSale(appId: string): Promise<void> {
  say('### Sale');
  try {
    const availability = await one(`/v1/apps/${appId}/appAvailabilityV2`);
    if (!availability) say('- availability: none set (the app is on sale nowhere)');
    else {
      say(
        `- available in new countries: ${String(availability.attributes.availableInNewTerritories)}`,
      );
      const states = new Map<string, number>();
      let path: string | null =
        `/v2/appAvailabilities/${availability.id}/territoryAvailabilities?limit=200`;
      while (path) {
        const page = (await api('GET', path)) as {
          data: Resource[];
          links?: { next?: string };
        };
        for (const t of page.data) {
          const a = t.attributes;
          const key = `${a.available ? 'on sale' : 'not on sale'} (${
            Array.isArray(a.contentStatuses) ? a.contentStatuses.join('+') : '?'
          })`;
          states.set(key, (states.get(key) ?? 0) + 1);
        }
        path = page.links?.next ? page.links.next.replace(API, '') : null;
      }
      for (const [key, count] of states) say(`- countries ${key}: ${count}`);
    }
  } catch (error) {
    say(`- availability could not be read: ${(error as Error).message.slice(0, 300)}`);
  }
  try {
    const schedule = await one(`/v1/apps/${appId}/appPriceSchedule`);
    say(`- price schedule: ${schedule ? 'set' : 'none (no price chosen yet)'}`);
  } catch (error) {
    say(`- price schedule could not be read: ${(error as Error).message.slice(0, 300)}`);
  }
  say('');
}

async function inspect(app: Resource, info: Resource, versionId: string): Promise<void> {
  say('### What the page holds now');
  for (const local of await list(`/v1/appInfos/${info.id}/appInfoLocalizations`)) {
    const a = local.attributes;
    say(
      `- app info ${text(a.locale)}: name "${short(a.name)}", subtitle "${short(a.subtitle)}", privacy ${short(a.privacyPolicyUrl, 120)}`,
    );
  }
  const locals = await list(`/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations`);
  for (const local of locals) {
    const a = local.attributes;
    say(`- version ${text(a.locale)}:`);
    say(`  - description: "${short(a.description, 120)}"`);
    say(`  - keywords: "${short(a.keywords, 100)}"`);
    say(`  - promotional text: "${short(a.promotionalText, 100)}"`);
    say(`  - support ${short(a.supportUrl, 120)}, marketing ${short(a.marketingUrl, 120)}`);
    const sets = await list(
      `/v1/appStoreVersionLocalizations/${local.id}/appScreenshotSets?include=appScreenshots&limit=50`,
    );
    for (const set of sets) {
      const shots = await list(`/v1/appScreenshotSets/${set.id}/appScreenshots?limit=50`);
      say(
        `  - ${text(set.attributes.screenshotDisplayType)}: ${shots.length} picture(s): ${shots.map((x) => text(x.attributes.fileName)).join(', ')}`,
      );
    }
    if (!sets.length) say('  - no screenshot sets');
    try {
      const placements = await list(
        `/v1/appStoreVersionLocalizations/${local.id}/placements?include=image&limit=50`,
      );
      const counts = new Map<string, number>();
      for (const x of placements) {
        const key = `${text(x.attributes.placementType)}/${text(x.attributes.placementGroup)} (${text(x.attributes.state)})`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      say(
        `  - asset library placements: ${counts.size ? [...counts].map(([key, n]) => `${n} x ${key}`).join(', ') : 'none'}`,
      );
    } catch (error) {
      say(
        `  - asset library placements could not be read: ${(error as Error).message.slice(0, 300)}`,
      );
    }
  }
  try {
    const ref = (await api('GET', '/v1/appAssetLibraryRefData')) as {
      data: Resource[] | Resource;
    };
    const data = Array.isArray(ref.data) ? ref.data[0] : ref.data;
    const dump = JSON.stringify(data?.attributes ?? {});
    // Only the parts about the header and the search results picture.
    const parts = [...dump.matchAll(/.{0,160}(HEADER|SEARCH_RESULTS).{0,160}/g)].map((m) => m[0]);
    say(`- asset library reference data, header and search parts (${parts.length}):`);
    for (const part of parts.slice(0, 40)) say(`  - ${part.slice(0, 400)}`);
    say(`- reference data keys: ${Object.keys(data?.attributes ?? {}).join(', ')}`);
  } catch (error) {
    say(
      `- asset library reference data could not be read: ${(error as Error).message.slice(0, 300)}`,
    );
  }
  try {
    const library = await one(`/v1/apps/${app.id}/assetLibrary`);
    say(`- asset library: ${library ? library.id : 'none'}`);
  } catch (error) {
    say(`- asset library could not be read: ${(error as Error).message.slice(0, 300)}`);
  }
  say('');
}

/**
 * Sends the version to App Review: one review submission holding this version, then
 * submitted. A submission left open earlier is reused. Stops if no build is attached.
 */
/**
 * The age rating form must say the app shows ads (Apple's "Advertising" descriptor); App
 * Review stops a submission whose form says otherwise. Every app information record that
 * is not the live one is set, so the version waiting for review carries the answer.
 */
async function fillAgeRating(appId: string): Promise<void> {
  const infos = await list(`/v1/apps/${appId}/appInfos`);
  const live = new Set(['READY_FOR_DISTRIBUTION', 'READY_FOR_SALE']);
  const pending = infos.filter(
    (i) => !live.has(text(i.attributes.state)) && !live.has(text(i.attributes.appStoreState)),
  );
  for (const info of pending.length ? pending : infos) {
    const declaration = await one(`/v1/appInfos/${info.id}/ageRatingDeclaration`);
    const state = text(info.attributes.state) || text(info.attributes.appStoreState);
    if (!declaration) {
      say(`- age rating (${state}): no form found`);
      continue;
    }
    const fields = Object.keys(declaration.attributes);
    if (!fields.includes('advertising')) {
      say(`- age rating (${state}): no "advertising" field; fields: ${fields.join(', ')}`);
      continue;
    }
    if (declaration.attributes.advertising === true) {
      say(`- age rating (${state}): Advertising is already Yes`);
      continue;
    }
    say(`- age rating (${state}): set Advertising to Yes (the game shows ads)`);
    if (DRY_RUN) continue;
    await write('PATCH', `/v1/ageRatingDeclarations/${declaration.id}`, {
      data: {
        type: 'ageRatingDeclarations',
        id: declaration.id,
        attributes: { advertising: true },
      },
    });
  }
}

/**
 * A submission App Review stopped (UNRESOLVED_ISSUES) goes back in once the form is put
 * right; the version in it keeps its build.
 */
async function resubmitStopped(appId: string): Promise<boolean> {
  const stopped = await list(
    `/v1/reviewSubmissions?filter[app]=${appId}&filter[platform]=IOS&filter[state]=UNRESOLVED_ISSUES`,
  );
  const submission = stopped[0];
  if (!submission) return false;
  say('- a submission App Review stopped is waiting: send it again');
  if (DRY_RUN) return true;
  await write('PATCH', `/v1/reviewSubmissions/${submission.id}`, {
    data: { type: 'reviewSubmissions', id: submission.id, attributes: { submitted: true } },
  });
  const after = await one(`/v1/reviewSubmissions/${submission.id}`);
  say(`- sent again: the submission is now ${text(after?.attributes.state) || 'submitted'}`);
  return true;
}

async function submitForReview(appId: string, versionId: string, versionString: string) {
  const build = await one(`/v1/appStoreVersions/${versionId}/build`);
  if (!build) {
    say(`- not sent: no build is attached to ${versionString} yet (run again once it is)`);
    return;
  }
  say(`- send ${versionString} (${text(build.attributes.version)}) for review`);
  if (DRY_RUN) return;
  const open = await list(
    `/v1/reviewSubmissions?filter[app]=${appId}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW,UNRESOLVED_ISSUES`,
  );
  const submission =
    open[0] ??
    (await write('POST', '/v1/reviewSubmissions', {
      data: {
        type: 'reviewSubmissions',
        attributes: { platform: 'IOS' },
        relationships: { app: { data: { type: 'apps', id: appId } } },
      },
    }))!.data;
  const items = await list(`/v1/reviewSubmissions/${submission.id}/items`);
  if (items.length === 0) {
    await write('POST', '/v1/reviewSubmissionItems', {
      data: {
        type: 'reviewSubmissionItems',
        relationships: {
          reviewSubmission: { data: { type: 'reviewSubmissions', id: submission.id } },
          appStoreVersion: { data: { type: 'appStoreVersions', id: versionId } },
        },
      },
    });
  }
  await write('PATCH', `/v1/reviewSubmissions/${submission.id}`, {
    data: { type: 'reviewSubmissions', id: submission.id, attributes: { submitted: true } },
  });
  const after = await one(`/v1/appStoreVersions/${versionId}`);
  say(`- sent: ${versionString} is now ${text(after?.attributes.appStoreState) || 'submitted'}`);
}

async function main(): Promise<void> {
  say(DRY_RUN ? '## App Store page: dry run, nothing changed' : '## App Store page: updated');
  const app = (await list(`/v1/apps?filter[bundleId]=${BUNDLE_ID}`))[0];
  if (!app) throw new Error(`No app with bundle id ${BUNDLE_ID}`);
  await inspectSale(app.id);
  say('');
  say('### Age rating');
  await fillAgeRating(app.id);
  const versions = await list(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=20`);
  let version = versions.find(
    (v) =>
      EDITABLE.has(text(v.attributes.appVersionState)) ||
      EDITABLE.has(text(v.attributes.appStoreState)),
  );
  // Every version so far is out or approved: the version package.json names comes next.
  // App Store Connect names versions without a trailing .0 (1.0, 1.0.1, 1.1).
  const next = APP_VERSION.replace(/\.0$/, '');
  const settled = versions.every((v) => DONE.has(text(v.attributes.appStoreState)));
  const known = versions.some(
    (v) => shortVersion(text(v.attributes.versionString)) === shortVersion(next),
  );
  if (!version && settled && !known) {
    say(`- new version ${next}: every earlier version is out or approved`);
    if (DRY_RUN) {
      say('  (dry run: not created; the real run creates it and fills it)');
      return;
    }
    const created = await write('POST', '/v1/appStoreVersions', {
      data: {
        type: 'appStoreVersions',
        attributes: { platform: 'IOS', versionString: next, releaseType: 'AFTER_APPROVAL' },
        relationships: { app: { data: { type: 'apps', id: app.id } } },
      },
    });
    version = created!.data;
  }
  if (!version && SUBMIT && (await resubmitStopped(app.id))) return;
  if (!version) {
    throw new Error(
      `No iOS version can be edited now (${versions.map((v) => `${text(v.attributes.versionString)}: ${text(v.attributes.appStoreState)}`).join(', ')})`,
    );
  }
  const versionString = text(version.attributes.versionString);
  say(`App: ${text(app.attributes.name)}, version ${versionString}`);
  say('');
  const info = await editableAppInfo(app.id);
  await inspect(app, info, version.id);
  say('### Texts');
  for (const listing of LISTINGS) await fillAppInfo(info, listing);
  const localIds = new Map<string, string | null>();
  const update = versions.some((v) => text(v.attributes.versionString) !== versionString);
  for (const listing of LISTINGS)
    localIds.set(listing.locale, await fillVersion(version.id, listing, update));
  say('');
  say('### Forms');
  await fillCategories(info);
  await fillContentRights(app);
  await fillCopyright(version);
  await fillReviewDetail(version.id);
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
  say('### Header and search results picture');
  if (!CREATIVE) say('- left as they are (not asked for)');
  else {
    const library = await one(`/v1/apps/${app.id}/assetLibrary`);
    if (!library) throw new Error('The app has no asset library');
    for (const lang of STORE_LANGS) {
      const listing = LISTINGS.find((l) => l.locale.startsWith(lang.code))!;
      await fillCreative(
        library.id,
        localIds.get(listing.locale) ?? null,
        lang.code,
        listing.locale,
      );
    }
  }
  say('');
  say('### Build');
  await attachBuild(app.id, version.id, versionString);
  say('');
  say('### Review');
  if (!SUBMIT) say('- not sent for review (not asked for)');
  else await submitForReview(app.id, version.id, versionString);
  say('');
  say('### Left for you');
  say(
    '- App Privacy has no API: App Store Connect > App Privacy > Get Started > "No, we do not collect data from this app" > Save > Publish',
  );
}

try {
  await main();
} finally {
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report.join('\n')}\n`);
}
