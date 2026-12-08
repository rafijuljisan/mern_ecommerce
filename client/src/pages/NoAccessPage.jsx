import { LogOut, ShieldAlert } from 'lucide-react';
import Button from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';

export default function NoAccessPage() {
  usePageTitle('No access');

  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <ShieldAlert className="size-7" aria-hidden="true" />
        </span>

        <h1 className="mt-5 text-xl font-bold text-slate-900">No admin access yet</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          You are signed in as <span className="font-semibold text-slate-700">{user?.email}</span>, but this account
          has no admin permissions. Ask a super admin to assign you a role, then sign in again.
        </p>

        <Button variant="secondary" size="lg" className="mt-6 w-full" onClick={logout}>
          <LogOut className="size-4" aria-hidden="true" />
          Sign out
        </Button>
      </div>
    </div>
  );
}