import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GalleryHorizontal, Plus, RefreshCw } from 'lucide-react';
import { BANNERS_KEY, deleteBanner, fetchBanners, updateBanner } from '@/api/banners';
import BannerFormModal from '@/components/banners/BannerFormModal';
import BannersTable from '@/components/banners/BannersTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/TableParts';
import { BANNER_TYPES } from '@/config/banners';
import { useAuth } from '@/hooks/useAuth';
import { useCrudActions } from '@/hooks/useCrudActions';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const TABS = [{ value: '', label: 'All' }, ...BANNER_TYPES];
const EMPTY = [];

export default function BannersPage() {
  usePageTitle('Sliders & Banners');

  const { can } = useAuth();
  const canCreate = can('banners.create');
  const canEdit = can('banners.edit');
  const canDelete = can('banners.delete');

  const [type, setType] = useState('');

  const listQuery = useQuery({ queryKey: BANNERS_KEY, queryFn: fetchBanners });
  const actions = useCrudActions({ queryKey: BANNERS_KEY, update: updateBanner, remove: deleteBanner, noun: 'banner' });

  const items = listQuery.data?.items ?? EMPTY;
  const total = listQuery.data?.meta?.total ?? items.length;
  const visible = useMemo(() => (type ? items.filter((banner) => banner.bannerType === type) : items), [items, type]);

  const activeSliders = useMemo(() => items.filter((b) => b.isActive && b.bannerType === 'slider').length, [items]);
  const activeSides = useMemo(() => items.filter((b) => b.isActive && b.bannerType === 'side').length, [items]);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Sliders & Banners"
        subtitle={
          listQuery.data
            ? `${formatNumber(total)} banner${total === 1 ? '' : 's'} · ${activeSliders} active slider${activeSliders === 1 ? '' : 's'}, ${activeSides} active side banner${activeSides === 1 ? '' : 's'}.`
            : 'Home page sliders and side banners.'
        }
      >
        <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()} disabled={listQuery.isFetching} aria-label="Refresh banners">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>

        {canCreate && (
          <Button size="sm" onClick={() => actions.openEditor({})}>
            <Plus className="size-4" aria-hidden="true" />
            Add banner
          </Button>
        )}
      </PageHeader>

      <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5" role="tablist" aria-label="Banner type">
        {TABS.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            role="tab"
            aria-selected={type === tab.value}
            onClick={() => setType(tab.value)}
            className={cn('rounded px-3 py-1 text-xs font-semibold transition', type === tab.value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100')}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {listQuery.data && total > items.length && (
        <Alert variant="info">Showing the first {formatNumber(items.length)} of {formatNumber(total)} banners.</Alert>
      )}

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load banners.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!listQuery.isPending && visible.length === 0 ? (
            <EmptyState
              icon={GalleryHorizontal}
              title={type ? 'No banners of this type' : 'No banners yet'}
              text={type ? 'Switch to another tab or add a banner.' : 'Upload a banner to show it on the home page.'}
            >
              {canCreate && (
                <Button size="sm" onClick={() => actions.openEditor({})}>
                  <Plus className="size-4" aria-hidden="true" />
                  Add banner
                </Button>
              )}
            </EmptyState>
          ) : (
            <BannersTable
              banners={visible}
              loading={listQuery.isPending}
              canEdit={canEdit}
              canDelete={canDelete}
              isPending={actions.isPending}
              onToggle={actions.toggle}
              onEdit={(banner) => actions.openEditor({ record: banner })}
              onDelete={actions.askDelete}
            />
          )}
        </div>
      )}

      {actions.editor && (
        <BannerFormModal key={actions.editor.record?.id ?? 'new'} banner={actions.editor.record} onClose={actions.closeEditor} />
      )}

      <ConfirmDialog
        open={Boolean(actions.confirm)}
        danger
        loading={actions.deleting}
        title="Delete banner?"
        message={actions.confirm ? `“${actions.confirm.title || 'Untitled banner'}” and its images will be permanently deleted. This cannot be undone.` : ''}
        confirmLabel="Delete"
        onClose={actions.closeConfirm}
        onConfirm={actions.confirmDelete}
      />
    </div>
  );
}