import { useEffect } from 'react';

/**
 * Shown when the phone number and the email belong to two different customer accounts.
 * The customer picks which one this order goes to (the server then finishes the order).
 */
export default function CustomerConflictDialog({ ctl }) {
  const { conflict, resolveConflict, cancelConflict, submitting } = ctl;

  useEffect(() => {
    if (!conflict) return undefined;
    const onKey = (event) => event.key === 'Escape' && cancelConflict();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [conflict, cancelConflict]);

  if (!conflict) return null;

  return (
    <div className="co-modal" role="dialog" aria-modal="true" aria-labelledby="co-conflict-title">
      <button type="button" className="co-modal__shade" aria-label="Close" tabIndex={-1} onClick={cancelConflict} />
      <div className="co-modal__card sf-panel">
        <h2 id="co-conflict-title" className="text-lg">
          We found two accounts
        </h2>
        <p className="mt-2 text-sm text-ink-soft">
          Your phone number and your email{conflict.maskedEmail ? ` (${conflict.maskedEmail})` : ''} belong to different customer accounts. Which one should this
          order go to?
        </p>

        <div className="mt-5 grid gap-2">
          <button type="button" className="sf-btn sf-btn--primary" disabled={submitting} onClick={() => resolveConflict('phone')}>
            Use the account of my phone number
          </button>
          <button type="button" className="sf-btn sf-btn--ghost" disabled={submitting} onClick={() => resolveConflict('email')}>
            Use the account of my email
          </button>
          <button type="button" className="sf-btn sf-btn--ghost" disabled={submitting} onClick={() => resolveConflict('new')}>
            Create a new account
          </button>
          <button type="button" className="mt-1 text-sm font-semibold text-ink-soft hover:text-ink" onClick={cancelConflict}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
