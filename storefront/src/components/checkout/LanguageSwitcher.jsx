import useLanguage from '@/hooks/useLanguage';
import { LANGUAGE_NAMES } from '@/i18n/translate';
import { cn } from '@/lib/utils';

/** English | বাংলা. Shown only when Bangla is switched on in admin Settings. */
export default function LanguageSwitcher({ className }) {
  const { lang, setLang, switchable, t } = useLanguage();
  if (!switchable) return null;

  return (
    <div role="group" aria-label={t('language_label')} className={cn('inline-flex rounded-full border border-line p-0.5 text-xs font-semibold', className)}>
      {Object.entries(LANGUAGE_NAMES).map(([code, name]) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={cn('rounded-full px-3 py-1 transition', lang === code ? 'bg-accent text-on-accent' : 'text-ink-soft hover:text-ink')}
        >
          {name}
        </button>
      ))}
    </div>
  );
}