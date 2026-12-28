import { describe, expect, it } from 'vitest';
import { REPO_URL } from '../site/links';
import { markdownDocs } from '../site/site';
import { LIMITS, LISTINGS, REVIEW_NOTES } from './listing';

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

      it('keeps to its own language', () => {
        if (listing.locale !== 'tr') return;
        const english = /\b(match|puzzle|tiles?|levels?|game|offline|brain|zen|relaxing)\b/i;
        for (const field of ['name', 'subtitle', 'promotionalText', 'keywords'] as const) {
          expect(listing[field], field).not.toMatch(english);
        }
        const prose = listing.description.replace(/https?:\/\/\S+/g, '');
        expect(prose).not.toMatch(english);
      });

      it('points at the support and privacy documents in the repository', () => {
        const docs = markdownDocs();
        const prefix = `${REPO_URL}/blob/main/`;
        for (const url of [listing.supportUrl, listing.privacyUrl]) {
          expect(url.startsWith(prefix), url).toBe(true);
          expect(docs.has(url.slice(prefix.length)), url).toBe(true);
          expect(listing.description).toContain(url);
        }
        // The developer site at the domain root, where AdMob reads app-ads.txt.
        expect(listing.marketingUrl).toBe('https://tahaozkilinc.github.io/');
      });
    });
  }

  it('makes no claim the app cannot back up', () => {
    for (const listing of LISTINGS) {
      expect(listing.description).toContain('648');
      expect(listing.description).not.toMatch(/#1|\bbest\b|en iyi|free forever/i);
    }
    expect(REVIEW_NOTES).toContain('offline');
  });

  it('answers every question App Review asked, within the notes field', () => {
    expect(REVIEW_NOTES.length).toBeLessThanOrEqual(4000);
    for (let n = 1; n <= 7; n++) expect(REVIEW_NOTES).toMatch(new RegExp(`^${n}\\. [A-Z]`, 'm'));
    expect(REVIEW_NOTES).toContain('648 levels');
    expect(REVIEW_NOTES).not.toMatch(/coming soon|opens soon/i);
  });
});
