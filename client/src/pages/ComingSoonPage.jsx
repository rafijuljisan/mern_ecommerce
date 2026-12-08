import { Hammer } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { usePageTitle } from '@/hooks/usePageTitle';

/** Placeholder for pages that are still being migrated from Laravel. */
export default function ComingSoonPage({ title }) {
  usePageTitle(title);

  return (
    <Card className="mx-auto mt-10 max-w-md p-8 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
        <Hammer className="size-6" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-lg font-bold text-slate-900">{title}</h1>
      <p className="mt-1.5 text-sm text-slate-500">This page is being migrated from the Laravel admin and will be available soon.</p>
    </Card>
  );
}