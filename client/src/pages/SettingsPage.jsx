import { useQuery } from '@tanstack/react-query';
import { SETTINGS_KEY, fetchSettings } from '@/api/settings';
import SettingsEditor from '@/components/settings/SettingsEditor';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';

const Block = ({ className }) => <div className={`animate-pulse rounded-md bg-slate-200/70 ${className}`} />;

function SettingsSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading settings">
      <div className="space-y-2">
        <Block className="h-7 w-40" />
        <Block className="h-4 w-80" />
      </div>
      <div className="flex flex-col gap-6 lg:flex-row">
        <Block className="h-72 w-full lg:w-60" />
        <div className="flex-1 space-y-4">
          <Card className="space-y-4 p-5">
            <Block className="h-5 w-40" />
            <Block className="h-10 w-full" />
            <Block className="h-10 w-full" />
          </Card>
          <Card className="space-y-4 p-5">
            <Block className="h-5 w-32" />
            <Block className="h-10 w-full" />
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  usePageTitle('Settings');

  const { can } = useAuth();

  // Always fetch fresh values when the page opens: the editor keeps its own draft afterwards.
  const query = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: fetchSettings,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  if (query.isPending) return <SettingsSkeleton />;

  if (query.isError) {
    return (
      <Alert variant="error">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{parseApiError(query.error, 'Could not load settings.').message}</span>
          <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      </Alert>
    );
  }

  return <SettingsEditor initial={query.data} readOnly={!can('settings.edit')} />;
}