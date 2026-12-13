import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GalleryHorizontal, Plus, RefreshCw } from 'lucide-react';
import { BANNERS_KEY, deleteBanner, fetchBanners, updateBanner } from '@/api/banners';
import BannerFormModal from '@/components/banners/BannerFormModal';
import BannersTable from '@/components/banners/BannersTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/TableParts';
import { BANNER_TYPES } from '@/config/banners';
import { useAuth } from '@/hooks/useAuth';
import { useCrudActions } from '@/hooks/useCrudActions';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const TABS = [{ value: '', label: 'All' }, ...BANNER_TYPES];
const EMPTY = [];

/**
 * Slides and banners for the "Hero & slider" settings section: the same list, tabs, table and modal
 * the Banners page had. Changes go straight to the banners API (banners.* permissions) and do not
 * use the settings Save bar.
 */
export default function HeroSlidesManager() {
  const { can } = useAuth();
  const canView = can('banners.view');
  const canCreate = can('banners.create');
  const canEdit = can('banners.edit');
  const canDelete = can('banners.delete');

  const [type, setType] = useState('');

  const listQuery = useQuery({ queryKey: BANNERS_KEY, queryFn: fetchBanners, enabled: canView });
  const actions = useCrudActions({ queryKey: BANNERS_KEY, update: updateBanner, remove: deleteBanner, noun: 'banner' });

  const items = listQuery.data?.items ?? EMPTY;
  const total = listQuery.data?.meta?.total ?? items.length;
  const visible = useMemo(() => (type ? items.filter((banner) => banner.bannerType === type) : items), [items, type]);

  const activeSliders = useMemo(() => items.filter((b) => b.isActive && b.bannerType === 'slider').length, [items]);
  const activeSides = useMemo(() => items.filter((b) => b.isActive && b.bannerType === 'side').length, [items]);

  if (!canView) {
    return (
      <div className="px-5 py-4">
        <Alert variant="info">You do not have permission to manage slides and banners. Ask a super admin for the banners permission.</Alert>
      </div>
    );
  }

  return (
    <div>
      <div className="divide-y divide-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5" role="tablist" aria-label="Banner type">
            {TABS.map((tab) => (
              <button
                key={tab.value || 'all'}
                type="button"
                role="tab"
                aria-selected={type === tab.value}
                onClick={() => setType(tab.value)}
                className={cn(
                  'rounded px-3 py-1 text-xs font-semibold transition',
                  type === tab.value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {listQuery.data && (
              <p className="hidden text-xs text-slate-500 sm:block">
                {activeSliders} active slider{activeSliders === 1 ? '' : 's'}, {activeSides} active side banner{activeSides === 1 ? '' : 's'}
              </p>
            )}

            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()} disabled={listQuery.isFetching} aria-label="Refresh banners">
              <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
            </Button>

            {canCreate && (
              <Button size="sm" onClick={() => actions.openEditor({})}>
                <Plus className="size-4" aria-hidden="true" />
                Add banner
              </Button>
            )}
          </div>
        </div>

        {listQuery.data && total > items.length && (
          <div className="px-5 py-3">
            <Alert variant="info">Showing the first {formatNumber(items.length)} of {formatNumber(total)} banners.</Alert>
          </div>
        )}

        {listQuery.isError && !listQuery.data ? (
          <div className="px-5 py-4">
            <Alert variant="error">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{parseApiError(listQuery.error, 'Could not load banners.').message}</span>
                <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
                  Try again
                </Button>
              </div>
            </Alert>
          </div>
        ) : !listQuery.isPending && visible.length === 0 ? (
          <EmptyState
            icon={GalleryHorizontal}
            title={type ? 'No banners of this type' : 'No slides yet'}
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