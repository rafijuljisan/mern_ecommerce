import { Link } from 'react-router-dom';

export default function TermsCheckbox({ ctl }) {
  const { prefix, form, setField, errors } = ctl;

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
          I agree to the{' '}
          <Link to="/policies/terms-conditions" target="_blank" rel="noopener" className="font-semibold text-accent-ink hover:underline">
            Terms and Conditions
          </Link>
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
