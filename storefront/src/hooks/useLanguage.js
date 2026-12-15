import { useContext } from 'react';
import { LanguageContext } from '@/context/language-context';

/** { lang, setLang, t, switchable }. `t('key', { name })` returns the text in the current language. */
export default function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside <LanguageProvider>');
  return context;
}