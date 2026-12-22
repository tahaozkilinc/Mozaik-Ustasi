import ar from './locales/ar.json';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import id from './locales/id.json';
import it from './locales/it.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import pt from './locales/pt.json';
import ru from './locales/ru.json';
import tr from './locales/tr.json';
import zh from './locales/zh.json';

export const LOCALES = [
  'tr',
  'en',
  'es',
  'pt',
  'de',
  'fr',
  'it',
  'ru',
  'ar',
  'ja',
  'ko',
  'zh',
  'id',
] as const;
export type Locale = (typeof LOCALES)[number];

export type MessageKey = keyof typeof tr;
type Messages = Record<MessageKey, string>;

export const MESSAGES: Record<Locale, Messages> = {
  tr,
  en,
  es,
  pt,
  de,
  fr,
  it,
  ru,
  ar,
  ja,
  ko,
  zh,
  id,
};

const FALLBACK: Locale = 'en';

export type Params = Record<string, string | number>;
export type Translate = (key: MessageKey, params?: Params) => string;

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function detectLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    // Indonesian devices may still report the old code "in".
    const base = tag.toLowerCase().split('-')[0]?.replace(/^in$/, 'id');
    if (isLocale(base)) return base;
  }
  return FALLBACK;
}

/**
 * Arabic mirrors the screens (the layout is flex and grid, so it follows `dir`); the play
 * board itself is drawn the same way round in every language.
 */
export function isRightToLeft(locale: Locale): boolean {
  return locale === 'ar';
}

export function createTranslator(locale: Locale): Translate {
  const messages = MESSAGES[locale];
  return (key, params) => {
    const template = messages[key] || MESSAGES[FALLBACK][key] || key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  };
}
