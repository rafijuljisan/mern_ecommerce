import { Eye } from 'lucide-react';
import { RowActions, SkeletonRows, Th } from '@/components/ui/TableParts';
import Tag from '@/components/ui/Tag';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const PREVIEW = 3;

export default function RolesTable({ roles, loading, dimmed, canEdit, canDelete, onView, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[720px] text-left text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            <Th>Role</Th>
            <Th>Permissions</Th>
            <Th align="right">Users</Th>
            <Th className="w-28" />
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={4} />
          ) : (
            roles.map((role) => (
              <tr key={role.id} className="transition-colors hover:bg-slate-50">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => onView(role)} className="text-left font-semibold capitalize text-slate-900 hover:text-primary-600">
                      {role.name}
                    </button>
                    {role.isSystem && <Tag color="blue">System</Tag>}
                  </div>
                  {role.description && <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{role.description}</p>}
                </td>

                <td className="px-3 py-2">
                  {role.permissions.length === 0 ? (
                    <span className="text-xs text-slate-400">No permissions</span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1">
                      {role.permissions.slice(0, PREVIEW).map((permission) => (
                        <Tag key={permission}>{permission}</Tag>
                      ))}
                      {role.permissions.length > PREVIEW && (
                        <span className="text-[11px] font-medium text-slate-500">+{role.permissions.length - PREVIEW} more</span>
                      )}
                    </div>
                  )}
                </td>

                <td className="px-3 py-2 text-right tabular-nums text-slate-600">{formatNumber(role.userCount)}</td>

                <td className="px-3 py-2">
                  <div className="flex items-center justify-end gap-0.5">
                    <button
                      type="button"
                      onClick={() => onView(role)}
                      aria-label={`View role ${role.name}`}
                      className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600"
                    >
                      <Eye className="size-4" aria-hidden="true" />
                    </button>
                    <RowActions
                      name={`role ${role.name}`}
                      canEdit={canEdit}
                      canDelete={canDelete && !role.isSystem}
                      onEdit={() => onEdit(role)}
                      onDelete={() => onDelete(role)}
                    />
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}