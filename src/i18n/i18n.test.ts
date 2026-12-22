import { describe, expect, it } from 'vitest';
import { createTranslator, detectLocale, LOCALES, MESSAGES } from './index';

const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();

describe('i18n', () => {
  const reference = MESSAGES.tr;

  it.each(LOCALES)('%s has every key with the same placeholders', (locale) => {
    const messages = MESSAGES[locale];
    expect(Object.keys(messages).sort()).toEqual(Object.keys(reference).sort());
    for (const [key, text] of Object.entries(messages)) {
      expect(text.trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      expect(placeholders(text), `${locale}:${key}`).toEqual(
        placeholders(reference[key as keyof typeof reference]),
      );
    }
  });

  it('fills placeholders', () => {
    expect(createTranslator('tr')('common.levelN', { n: 7 })).toBe('Seviye 7');
    expect(createTranslator('en')('home.cityProgress', { done: 3, total: 8 })).toBe(
      '3/8 stone pieces',
    );
  });

  it('picks the first supported device language', () => {
    expect(detectLocale(['sv-SE', 'pt-BR', 'en'])).toBe('pt');
    expect(detectLocale(['sv'])).toBe('en');
    expect(detectLocale(['zh-Hans-CN'])).toBe('zh');
    expect(detectLocale(['in-ID'])).toBe('id');
    expect(detectLocale(['TR-tr'])).toBe('tr');
  });
});
