/**
 * Where the game's pages live, shared by the website and the store listing. The support and
 * privacy pages are kept in the repository as Markdown documents (docs/), which GitHub shows
 * as pages, so the store links work without any hosting to switch on. The website on GitHub
 * Pages carries the same text.
 */
export const REPO_URL = 'https://github.com/tahaozkilinc/Mozaik-Ustasi';
export const SUPPORT_FORM_URL = `${REPO_URL}/issues/new?template=support.yml`;

export type DocLang = 'en' | 'tr';
export type DocPage = 'support' | 'privacy';

/** Each document's path in the repository. */
export const DOC_PATHS: Readonly<Record<DocLang, Readonly<Record<DocPage, string>>>> = {
  en: { support: 'docs/support.md', privacy: 'docs/privacy.md' },
  tr: { support: 'docs/tr/destek.md', privacy: 'docs/tr/gizlilik.md' },
};

/** The address GitHub shows a document at. */
export const docUrl = (page: DocPage, lang: DocLang): string =>
  `${REPO_URL}/blob/main/${DOC_PATHS[lang][page]}`;
