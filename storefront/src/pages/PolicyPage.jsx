import { Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileQuestion } from 'lucide-react';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import PageSpinner from '@/components/ui/PageSpinner';
import { POLICY_PAGES } from '@/config/policies';
import useSeo from '@/hooks/useSeo';

/** /policies/:slug: picks the page from the registry and shows it under a breadcrumb. */
export default function PolicyPage() {
  const { slug } = useParams();
  const page = Object.hasOwn(POLICY_PAGES, slug) ? POLICY_PAGES[slug] : null;

  useSeo({
    title: page?.title ?? 'Page not found',
    description: page?.description,
    noindex: !page,
  });

  if (!page) {
    return (
      <div className="sf-container flex min-h-[50vh] flex-col items-center justify-center gap-5 py-20 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-accent-100 text-accent-ink">
          <FileQuestion className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl">Page not found</h1>
          <p className="text-ink-soft">We could not find the page you were looking for.</p>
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

  const { Component } = page;

  return (
    <div className="sf-container pb-12 pt-5 sm:pt-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: page.title }]} />
      <Suspense fallback={<PageSpinner />}>
        <Component />
      </Suspense>
    </div>
  );
}