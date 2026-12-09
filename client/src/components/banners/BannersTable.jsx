import { ImageOff } from 'lucide-react';
import { RowActions, SkeletonRows, Th } from '@/components/ui/TableParts';
import { Toggle } from '@/components/ui/fields';
import Tag from '@/components/ui/Tag';
import { BANNER_TYPE_LABELS } from '@/config/banners';
import { assetUrl } from '@/lib/assets';
import { titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function BannersTable({ banners, loading, canEdit, canDelete, isPending, onToggle, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            <Th>Banner</Th>
            <Th>Type</Th>
            <Th align="center">Order</Th>
            <Th align="center">Active</Th>
            <Th className="w-20" />
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={5} />
          ) : (
            banners.map((banner) => {
              const thumb = assetUrl(banner.image, 'thumb');
              const name = banner.title || 'Untitled banner';

              return (
                <tr key={banner.id} className="transition-colors hover:bg-slate-50">
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-12 w-24 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-slate-50">
                        {thumb ? (
                          <img src={thumb} alt="" loading="lazy" className="size-full object-cover" />
                        ) : (
                          <ImageOff className="size-4 text-slate-300" aria-hidden="true" />
                        )}
                      </span>

                      <div className="min-w-0">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => onEdit(banner)}
                            className={cn('block max-w-[18rem] truncate text-left font-semibold hover:text-primary-600', banner.title ? 'text-slate-900' : 'text-slate-400')}
                          >
                            {name}
                          </button>
                        ) : (
                          <span className={cn('block max-w-[18rem] truncate font-semibold', banner.title ? 'text-slate-900' : 'text-slate-400')}>{name}</span>
                        )}

                        <span className="block max-w-[18rem] truncate text-[11px] text-slate-400">{banner.linkUrl || 'No link'}</span>
                        {banner.mobileImage && <span className="text-[11px] text-slate-400">+ mobile image</span>}
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-1.5">
                    <Tag color={banner.bannerType === 'slider' ? 'blue' : 'gray'}>{BANNER_TYPE_LABELS[banner.bannerType] ?? titleCase(banner.bannerType)}</Tag>
                  </td>

                  <td className="px-3 py-1.5 text-center tabular-nums text-slate-600">{banner.sortOrder}</td>

                  <td className="px-3 py-1.5 text-center">
                    <Toggle
                      size="sm"
                      label={`${name} active`}
                      checked={banner.isActive}
                      disabled={!canEdit || isPending(banner.id, 'isActive')}
                      onChange={() => onToggle(banner, 'isActive')}
                    />
                  </td>

                  <td className="px-3 py-1.5">
                    <RowActions name={name} canEdit={canEdit} canDelete={canDelete} onEdit={() => onEdit(banner)} onDelete={() => onDelete(banner)} />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}