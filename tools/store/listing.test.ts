import { describe, expect, it } from 'vitest';
import { buildSite, pagePath } from '../site/site';
import { LIMITS, LISTINGS, REVIEW_NOTES, SITE_URL } from './listing';

describe('App Store listing', () => {
  for (const listing of LISTINGS) {
    describe(listing.language, () => {
      it("fits Apple's length limits", () => {
        for (const [field, limit] of Object.entries(LIMITS)) {
          const text = listing[field as keyof typeof LIMITS];
          expect(text.length, field).toBeLessThanOrEqual(limit);
          expect(text.trim().length, field).toBeGreaterThan(0);
        }
      });

      it('uses each keyword once and spends none on words of the name or subtitle', () => {
        const words = listing.keywords.split(',');
        expect(words.every((word) => word === word.trim() && word.length > 0)).toBe(true);
        expect(new Set(words).size).toBe(words.length);
        const titled = `${listing.name} ${listing.subtitle}`.toLocaleLowerCase('tr');
        for (const word of words) expect(titled.split(/[^\p{L}\d]+/u)).not.toContain(word);
      });

      it('points at pages the website builds', () => {
        const pages = buildSite();
        for (const url of [listing.supportUrl, listing.marketingUrl, listing.privacyUrl]) {
          expect(url.startsWith(SITE_URL)).toBe(true);
          const path = url.slice(SITE_URL.length);
          expect(pages.has(`${path}index.html`), url).toBe(true);
        }
        expect(pages.has(pagePath('en', 'privacy'))).toBe(true);
      });
    });
  }

  it('makes no claim the app cannot back up', () => {
    for (const listing of LISTINGS) {
      expect(listing.description).toContain('432');
      expect(listing.description).not.toMatch(/#1|\bbest\b|en iyi|free forever/i);
    }
    expect(REVIEW_NOTES).toContain('offline');
  });
});
