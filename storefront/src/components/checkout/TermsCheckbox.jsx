import { Link } from 'react-router-dom';
import useLanguage from '@/hooks/useLanguage';

export default function TermsCheckbox({ ctl }) {
  const { prefix, form, setField, errors } = ctl;
  const { t } = useLanguage();
  const before = t('terms_before');
  const after = t('terms_after');

  return (
    <div>
      <label className="flex items-start gap-2.5 text-sm text-ink-soft">
        <input
          id={`${prefix}-agreeTerms`}
          type="checkbox"
          checked={form.agreeTerms}
          onChange={(event) => setField('agreeTerms', event.target.checked)}
          aria-invalid={errors.agreeTerms ? 'true' : undefined}
          className="mt-0.5 size-4 shrink-0 accent-[var(--sf-accent-600)]"
        />
        <span>
          {before && `${before} `}
          <Link to="/policies/terms-conditions" target="_blank" rel="noopener" className="font-semibold text-accent-ink hover:underline">
            {t('terms_link')}
          </Link>
          {after && ` ${after}`}
        </span>
      </label>
      {errors.agreeTerms && (
        <p className="co-error" role="alert">
          {errors.agreeTerms}
        </p>
      )}
    </div>
  );
}