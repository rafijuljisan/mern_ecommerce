import { useQuery } from '@tanstack/react-query';
import { TWO_FACTOR_KEY, fetchTwoFactorStatus } from '@/api/account';
import DeleteAccountCard from '@/components/account/DeleteAccountCard';
import PasswordCard from '@/components/account/PasswordCard';
import { LoadError } from '@/components/account/QueryStates';
import TwoFactorCard from '@/components/account/TwoFactorCard';
import usePageTitle from '@/hooks/usePageTitle';

export default function SecurityPage() {
  usePageTitle('Security');
  const { data: status, error, refetch } = useQuery({ queryKey: TWO_FACTOR_KEY, queryFn: fetchTwoFactorStatus });

  if (error) return <LoadError error={error} onRetry={refetch} fallback="We could not load your security settings." />;

  return (
    <div className="space-y-6">
      {status ? <PasswordCard hasPassword={status.hasPassword} /> : <div className="h-72 animate-pulse rounded-card bg-sunken" role="status" aria-label="Loading" />}
      <TwoFactorCard status={status} />
      <DeleteAccountCard />
    </div>
  );
}
