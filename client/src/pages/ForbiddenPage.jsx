import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { usePageTitle } from '@/hooks/usePageTitle';

export default function ForbiddenPage() {
  usePageTitle('No permission');

  return (
    <Card className="mx-auto mt-10 max-w-md p-8 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
        <ShieldAlert className="size-6" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-lg font-bold text-slate-900">You don&apos;t have permission</h1>
      <p className="mt-1.5 text-sm text-slate-500">
        Your role does not include access to this page. Ask a super admin if you need it.
      </p>
      <Link to="/" className="mt-5 inline-block text-sm font-semibold text-primary-600 hover:text-primary-700">
        Back to home
      </Link>
    </Card>
  );
}