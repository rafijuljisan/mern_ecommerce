import { useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { LOOKUP_MAX_LENGTH, LOOKUP_MIN_LENGTH, cleanLookup } from '@/config/tracking';

/**
 * One input for an order number or a phone number. `onSubmit` receives the cleaned value;
 * `error` is a message from the server (not found, too many lookups).
 */
export default function TrackForm({ initialValue = '', busy = false, error = null, onSubmit }) {
  const [value, setValue] = useState(initialValue);
  const [localError, setLocalError] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const cleaned = cleanLookup(value);

    if (cleaned.length < LOOKUP_MIN_LENGTH) {
      setLocalError('Enter your order number or phone number.');
      return;
    }

    setLocalError(null);
    onSubmit(cleaned);
  };

  const message = localError ?? error;

  return (
    <form onSubmit={handleSubmit} noValidate className="sf-panel space-y-4 p-5 sm:p-6">
      <div>
        <label htmlFor="track-query" className="mb-1.5 block text-xs font-semibold text-ink-soft">
          Order number or phone number
        </label>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
            aria-hidden="true"
          />
          <input
            id="track-query"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            value={value}
            maxLength={LOOKUP_MAX_LENGTH}
            placeholder="Your order number, or 01XXXXXXXXX"
            onChange={(event) => {
              setValue(event.target.value);
              setLocalError(null);
            }}
            aria-invalid={Boolean(message)}
            aria-describedby={message ? 'track-error' : undefined}
            className="h-12 w-full rounded-control border border-line-strong bg-surface pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
          />
        </div>

        {message && (
          <p id="track-error" role="alert" className="mt-2 text-sm font-medium text-danger">
            {message}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={busy}
        className="sf-btn sf-btn--primary sf-btn--block disabled:cursor-not-allowed disabled:opacity-70"
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
        {busy ? 'Looking up…' : 'Track order'}
      </button>
    </form>
  );
}