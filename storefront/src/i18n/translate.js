import bn from '@/i18n/bn';
import en from '@/i18n/en';

export const LANGUAGES = { en, bn };
export const LANGUAGE_NAMES = { en: 'English', bn: 'বাংলা' };

const fill = (text, params) => text.replace(/\{(\w+)\}/g, (match, name) => (params[name] ?? match));

/**
 * Returns t(key, params). A missing Bangla key falls back to English, then to the key itself.
 * With a numeric `count`, the "_one" / "_other" variant of the key is used when it exists.
 */
export function createTranslator(lang) {
  const dictionary = LANGUAGES[lang] ?? en;

  return function t(key, params = {}) {
    let text;

    if (typeof params.count === 'number') {
      const form = params.count === 1 ? 'one' : 'other';
      text = dictionary[`${key}_${form}`] ?? en[`${key}_${form}`];
    }

    text ??= dictionary[key] ?? en[key] ?? key;
    return fill(String(text), params);
  };
}