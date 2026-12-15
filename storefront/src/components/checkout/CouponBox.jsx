import { useState } from 'react';
import { ChevronDown, Tag, X } from 'lucide-react';
import useLanguage from '@/hooks/useLanguage';
import useMoney from '@/hooks/useMoney';
import { cn } from '@/lib/utils';

/** Collapsed "Have a coupon code?" box. The discount itself is calculated by the server quote. */
export default function CouponBox({ ctl }) {
  const { prefix, form, setField, errors, appliedCoupon, applyCoupon, removeCoupon, quote } = ctl;
  const { t } = useLanguage();
  const money = useMoney();
  const [open, setOpen] = useState(Boolean(appliedCoupon));

  const coupon = quote.data?.coupon;
  const valid = Boolean(appliedCoupon && coupon?.valid);
  const error = errors.couponCode || (appliedCoupon && coupon && !coupon.valid ? coupon.error : '');

  return (
    <div>
      <button
        type="button"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline"
        aria-expanded={open}
        aria-controls={`${prefix}-coupon`}
        onClick={() => setOpen((value) => !value)}
      >
        <Tag className="size-4" aria-hidden="true" />
        {open ? t('coupon_hide') : t('coupon_open')}
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open && (
        <div id={`${prefix}-coupon`} className="mt-2.5">
          {valid ? (
            <div className="flex items-center justify-between gap-3 rounded-control border border-success/40 bg-success/10 px-3 py-2 text-sm">
              <span>
                <b className="font-bold">{coupon.code}</b> {t('coupon_applied')}
                {quote.data.summary.discount > 0 && <span className="text-success"> · −{money(quote.data.summary.discount)}</span>}
              </span>
              <button type="button" onClick={removeCoupon} aria-label={t('coupon_remove')} className="text-ink-soft hover:text-danger">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                id={`${prefix}-couponCode`}
                className="co-input uppercase"
                value={form.couponCode}
                placeholder={t('coupon_placeholder')}
                autoComplete="off"
                aria-invalid={error ? 'true' : undefined}
                onChange={(event) => setField('couponCode', event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    applyCoupon();
                  }
                }}
              />
              <button type="button" className="sf-btn sf-btn--ghost shrink-0" onClick={applyCoupon} disabled={!form.couponCode.trim()}>
                {t('apply')}
              </button>
            </div>
          )}
          {error && (
            <p className="co-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}