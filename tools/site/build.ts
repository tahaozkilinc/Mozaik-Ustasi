import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildSite, cleanEmail } from './site';

/**
 * Writes the website to dist-site/. The support address and store links come from the
 * environment (repository variables in CI), so none of them is written into the code.
 */
const OUT = 'dist-site';
const email = process.env.SUPPORT_EMAIL ?? '';
if (email && !cleanEmail(email))
  console.warn('SUPPORT_EMAIL does not look like an address; left out.');

rmSync(OUT, { recursive: true, force: true });
const pages = buildSite({
  supportEmail: email,
  appStoreUrl: process.env.APP_STORE_URL,
  playStoreUrl: process.env.PLAY_STORE_URL,
});
for (const [path, html] of pages) {
  const file = join(OUT, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}
// GitHub Pages would otherwise run Jekyll over the files.
writeFileSync(join(OUT, '.nojekyll'), '');
console.log(`site: ${pages.size} pages${cleanEmail(email) ? ', with a support address' : ''}`);
