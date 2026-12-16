import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { artifactPlugin } from './build/artifactPlugin.ts';
import { serviceWorkerPlugin } from './build/serviceWorkerPlugin.ts';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact';
  return {
    base: './',
    define: {
      __APP_VERSION__: JSON.stringify(version),
    },
    publicDir: artifact ? false : 'public',
    plugins: artifact ? [artifactPlugin()] : [serviceWorkerPlugin()],
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
      outDir: artifact ? 'dist-artifact' : 'dist',
      modulePreload: artifact ? { polyfill: false } : undefined,
    },
    test: {
      include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
      environment: 'node',
      testTimeout: 60_000,
    },
  };
});
