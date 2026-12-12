import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { TWO_FACTOR_KEY, fetchTwoFactorStatus } from '@/api/account';
import { logoutAll } from '@/api/auth';
import PasswordCard from '@/components/profile/PasswordCard';
import ProfileInfoCard from '@/components/profile/ProfileInfoCard';
import TwoFactorCard from '@/components/profile/TwoFactorCard';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

export default function ProfilePage() {
  usePageTitle('My Profile');

  const { logout } = useAuth();
  const toast = useToast();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const statusQuery = useQuery({ queryKey: TWO_FACTOR_KEY, queryFn: fetchTwoFactorStatus });
  const status = statusQuery.data;

  const signOutEverywhere = useMutation({
    mutationFn: logoutAll,
    onSuccess: () => logout(), // clears this browser too
    onError: (error) => {
      toast.error(parseApiError(error, 'Could not sign you out of all devices.').message);
      setConfirmSignOut(false);
    },
  });

  return (
    <div className="space-y-4">
      <PageHeader title="My Profile" subtitle="Manage your details, password and sign-in security." />

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <ProfileInfoCard />
          {status && <PasswordCard hasPassword={status.hasPassword} />}
        </div>

        <div className="space-y-4">
          <TwoFactorCard status={status} />

          <Panel title="Sessions" description="Signed in on a device you no longer use? End every session, including this one.">
            <Button variant="secondary" size="sm" onClick={() => setConfirmSignOut(true)}>
              <LogOut className="size-4" aria-hidden="true" />
              Sign out of all devices
            </Button>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSignOut}
        loading={signOutEverywhere.isPending}
        title="Sign out of all devices?"
        message="You will be signed out here too and need to sign in again."
        confirmLabel="Sign out everywhere"
        onClose={() => setConfirmSignOut(false)}
        onConfirm={() => signOutEverywhere.mutate()}
      />
    </div>
  );
}