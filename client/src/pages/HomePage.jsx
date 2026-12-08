import { CheckCircle2, LogOut } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import Button from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';

/** Temporary landing page to verify authentication. Replaced by the layout + dashboard in the next step. */
export default function HomePage() {
  usePageTitle('Home');

  const { user, logout } = useAuth();

  const details = [
    { label: 'Name', value: user.name },
    { label: 'Email', value: user.email },
    { label: 'Role', value: user.isSuperAdmin ? 'Super admin' : user.role?.name ?? 'Direct permissions' },
    { label: 'Permissions', value: String(user.permissions.length) },
    { label: 'Finance access', value: user.canAccessFinance ? 'Yes' : 'No' },
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <BrandMark />

        <div className="mt-8 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Authentication is working</h1>
            <p className="text-sm text-slate-500">The admin layout and dashboard replace this page next.</p>
          </div>
        </div>

        <dl className="mt-6 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {details.map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <dt className="text-slate-500">{label}</dt>
              <dd className="truncate font-medium text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>

        <Button variant="secondary" size="lg" className="mt-6 w-full" onClick={logout}>
          <LogOut className="size-4" aria-hidden="true" />
          Sign out
        </Button>
      </div>
    </div>
  );
}