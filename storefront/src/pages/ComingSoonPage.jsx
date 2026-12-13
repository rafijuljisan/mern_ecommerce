import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Hammer } from 'lucide-react';

const titleCase = (text) => text.replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

/** Shown for storefront routes that are built in the next steps, so every menu link already lands somewhere sensible. */
export default function ComingSoonPage() {
  const { pathname } = useLocation();
  const title = titleCase(pathname.split('/').filter(Boolean).pop() ?? 'This page');

  return (
    <div className="sf-container flex min-h-[50vh] flex-col items-center justify-center gap-5 py-20 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-accent-100 text-accent-ink">
        <Hammer className="size-6" aria-hidden="true" />
      </span>
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl">{title}</h1>
        <p className="text-ink-soft">This page is being built in the next step of the storefront.</p>
      </div>
      <Link
        to="/"
        className="inline-flex h-11 items-center gap-2 rounded-control bg-accent px-6 text-sm font-semibold text-on-accent transition hover:bg-accent-700"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to home
      </Link>
    </div>
  );
}