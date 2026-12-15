import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

const SW_FILE = 'sw.js';
const TEMPLATE = new URL('./sw-template.js', import.meta.url);
/** Browsers that run the game all take woff2; the woff fallbacks would only bloat the cache. */
const SKIPPED = [/\.woff$/, /\.map$/];

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

/**
 * Writes dist/sw.js after the bundle: every emitted file is precached, and the cache name
 * is a hash of their contents so a new build replaces the old cache on activation.
 */
export function serviceWorkerPlugin(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'mozaik-service-worker',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    closeBundle() {
      const outDir = join(config.root, config.build.outDir);
      const files = listFiles(outDir)
        .map((path) => relative(outDir, path).split(sep).join('/'))
        .filter((file) => file !== SW_FILE && !SKIPPED.some((pattern) => pattern.test(file)))
        .sort();
      const hash = createHash('sha256');
      for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));
      const cacheName = `mozaik-${hash.digest('hex').slice(0, 12)}`;
      const precache = JSON.stringify(files.map((file) => `./${file}`));
      const source = readFileSync(TEMPLATE, 'utf8')
        .replace('__CACHE_NAME__', cacheName)
        .replace('/* __PRECACHE_LIST__ */ []', precache);
      writeFileSync(join(outDir, SW_FILE), source);
    },
  };
}
