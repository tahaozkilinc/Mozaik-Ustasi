import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DOC_PATHS } from './links';
import {
  buildSite,
  markdownDocs,
  cleanEmail,
  cleanStoreUrl,
  escapeHtml,
  pagePath,
  relativeLink,
  SUPPORT_FORM_URL,
} from './site';

describe('website', () => {
  it('has a home, support and privacy page in English and Turkish', () => {
    expect([...buildSite().keys()].sort()).toEqual([
      'index.html',
      'privacy/index.html',
      'support/index.html',
      'tr/index.html',
      'tr/privacy/index.html',
      'tr/support/index.html',
    ]);
  });

  it('links only to pages it has', () => {
    const pages = buildSite();
    for (const [path, html] of pages) {
      for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
        if (/^(https:|mailto:)/.test(href!)) continue;
        const resolved = new URL(href!, `https://site.test/${path}`).pathname.slice(1);
        const target =
          resolved.endsWith('/') || resolved === '' ? `${resolved}index.html` : resolved;
        expect(pages.has(target), `${path} -> ${href}`).toBe(true);
      }
    }
  });

  it('always offers the support form and shows an address only when one is given', () => {
    const without = buildSite().get('support/index.html')!;
    expect(without).toContain(SUPPORT_FORM_URL);
    expect(without).not.toContain('mailto:');
    const withEmail = buildSite({ supportEmail: 'help@example.com' }).get('tr/support/index.html')!;
    expect(withEmail).toContain('mailto:help@example.com');
  });

  it('refuses addresses and store links that are not what they claim', () => {
    expect(cleanEmail(' help@example.com ')).toBe('help@example.com');
    expect(cleanEmail('help@example.com"><script>')).toBeNull();
    expect(cleanEmail('')).toBeNull();
    expect(cleanStoreUrl('https://apps.apple.com/app/id1', 'apps.apple.com')).toBe(
      'https://apps.apple.com/app/id1',
    );
    expect(cleanStoreUrl('http://apps.apple.com/app/id1', 'apps.apple.com')).toBeNull();
    expect(cleanStoreUrl('https://evil.example/apps.apple.com', 'apps.apple.com')).toBeNull();
    expect(buildSite({ supportEmail: '<b>@x.io' }).get('support/index.html')).not.toContain('<b>');
  });

  it('shows store buttons once there are store links, and "coming soon" before', () => {
    expect(buildSite().get('index.html')).toContain('Coming soon');
    const live = buildSite({ appStoreUrl: 'https://apps.apple.com/app/id1' }).get('index.html')!;
    expect(live).toContain('href="https://apps.apple.com/app/id1"');
    expect(live).not.toContain('Coming soon');
  });

  it('escapes text and builds relative links', () => {
    expect(escapeHtml(`<a href="x">'&`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
    expect(relativeLink('tr/support/index.html', pagePath('en', 'privacy'))).toBe('../../privacy/');
    expect(relativeLink('index.html', pagePath('en', 'home'))).toBe('./');
    expect(relativeLink('support/index.html', pagePath('tr', 'home'))).toBe('../tr/');
  });

  it('carries a strict content security policy and no outside resources', () => {
    for (const html of buildSite().values()) {
      expect(html).toContain("default-src 'none'");
      expect(html).not.toMatch(/<script|src="https?:/);
    }
  });

  it('keeps the support and privacy documents in docs/ the same as the site', () => {
    const docs = markdownDocs();
    expect([...docs.keys()].sort()).toEqual(
      Object.values(DOC_PATHS)
        .flatMap((paths) => Object.values(paths))
        .sort(),
    );
    for (const [path, text] of docs) {
      expect(readFileSync(path, 'utf8'), `${path}: run npm run site`).toBe(text);
    }
  });
});
