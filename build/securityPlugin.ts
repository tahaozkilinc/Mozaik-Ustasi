import type { Plugin } from 'vite';

/**
 * The page may run only the game's own bundled scripts: no inline or injected script, no
 * eval, no plugins, frames or forms, and no network requests beyond its own files. AdMob
 * draws its ads natively, outside the page, so it needs nothing here. Inline styles stay
 * allowed because the painted backgrounds are SVG with style attributes.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self' data: blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export function contentSecurityPlugin(): Plugin {
  return {
    name: 'mozaik-content-security',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  };
}
