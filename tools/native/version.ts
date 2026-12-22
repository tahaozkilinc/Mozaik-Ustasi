import { readFileSync } from 'node:fs';
import type { BuildEnv } from './nativeConfig';

/** The version shown to players comes from package.json; the build number from CI. */
export function buildVersion(env: BuildEnv): { code: number; name: string } {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  const code = Number(env.BUILD_NUMBER ?? '1');
  if (!Number.isInteger(code) || code < 1) throw new Error(`bad BUILD_NUMBER: ${env.BUILD_NUMBER}`);
  return { code, name: version };
}
