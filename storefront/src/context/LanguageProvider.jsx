import { useCallback, useMemo, useState } from 'react';
import { LanguageContext } from '@/context/language-context';
import useSettings from '@/hooks/useSettings';
import { createTranslator } from '@/i18n/translate';

const STORAGE_KEY = 'sf:lang';
const isLanguage = (value) => value === 'bn' || value === 'en';

function readChoice() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Which language the cart and checkout speak.
 * - Bangla switched off in admin: always English.
 * - Otherwise the customer's own choice, else the admin's default language.
 */
export default function LanguageProvider({ children }) {
  const { settings } = useSettings();
  const { banglaEnabled, defaultLanguage } = settings.checkout;
  const [choice, setChoice] = useState(readChoice);

  const lang = banglaEnabled ? (choice ?? defaultLanguage) : 'en';

  const setLang = useCallback((next) => {
    if (!isLanguage(next)) return;
    setChoice(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* private mode: the choice just lasts until the page is closed */
    }
  }, []);

  const t = useMemo(() => createTranslator(lang), [lang]);
  const value = useMemo(() => ({ lang, setLang, t, switchable: banglaEnabled }), [lang, setLang, t, banglaEnabled]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}