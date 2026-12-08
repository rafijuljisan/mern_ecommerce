import { STOREFRONT_URL } from '@/config/app';
import { cn } from '@/lib/utils';

/** How the home page may look in Google. */
export function SerpPreview({ storeName, slogan, description }) {
  let host = STOREFRONT_URL;
  try {
    host = new URL(STOREFRONT_URL).host;
  } catch {
    // Keep the raw value when the URL is not parseable.
  }

  const title = [storeName || 'Your store', slogan].filter(Boolean).join(' – ');
  const snippet = description
    ? description.length > 160
      ? `${description.slice(0, 157).trimEnd()}…`
      : description
    : 'Add a description to control what search engines show here.';

  return (
    <div className="max-w-xl rounded-lg border border-slate-200 bg-white px-4 py-3">
      <p className="truncate text-xs text-slate-600">{host}</p>
      <p className="mt-0.5 truncate text-lg font-medium leading-snug text-blue-700">{title}</p>
      <p className={cn('mt-0.5 text-sm leading-snug', description ? 'text-slate-600' : 'italic text-slate-400')}>{snippet}</p>
    </div>
  );
}

export function AnnouncementPreview({ text, enabled }) {
  const messages = String(text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (messages.length === 0) return <p className="text-xs text-slate-400">Add at least one message to see a preview.</p>;

  return (
    <div>
      <div
        className={cn(
          'overflow-hidden whitespace-nowrap rounded-lg bg-primary-600 px-4 py-2 text-center text-xs font-medium text-white',
          !enabled && 'opacity-50'
        )}
      >
        {messages.join('   ✦   ')}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {enabled ? 'On the storefront this text scrolls.' : 'The bar is currently switched off.'}
      </p>
    </div>
  );
}

export function OrderNumberPreview({ prefix }) {
  const label = String(prefix ?? '').trim() || 'ORD';

  return (
    <p className="text-sm text-slate-600">
      Orders will look like{' '}
      <code className="rounded-md bg-white px-2 py-1 font-mono text-sm font-semibold text-slate-900 ring-1 ring-slate-200">
        {label}-000123
      </code>
    </p>
  );
}