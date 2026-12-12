import { RefreshCw } from 'lucide-react';

/** Shown only on a first visit while the store settings load, or when they cannot be loaded at all. */
export default function BootScreen({ error = false, onRetry }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      {error ? (
        <>
          <div className="space-y-1.5">
            <h1 className="text-xl">We’ll be right back</h1>
            <p className="max-w-sm text-ink-soft">The store could not be loaded. Please check your connection and try again.</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-10 items-center gap-2 rounded-control bg-accent px-5 text-sm font-semibold text-on-accent transition hover:bg-accent-700"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Try again
          </button>
        </>
      ) : (
        <>
          <span className="size-9 animate-spin rounded-full border-2 border-line-strong border-t-accent" aria-hidden="true" />
          <span className="sr-only">Loading</span>
        </>
      )}
    </div>
  );
}