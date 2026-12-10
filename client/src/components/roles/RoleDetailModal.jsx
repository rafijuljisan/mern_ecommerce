import { useQuery } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { ROLES_KEY, fetchRole } from '@/api/roles';
import { actionLabel, moduleLabel } from '@/components/roles/PermissionMatrix';
import Alert from '@/components/ui/Alert';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Tag from '@/components/ui/Tag';
import { parseApiError } from '@/lib/errors';

/** Read-only view: granted permissions by module and the users holding the role. */
export default function RoleDetailModal({ roleId, catalog, canEdit, onEdit, onClose }) {
  const query = useQuery({ queryKey: [...ROLES_KEY, 'detail', roleId], queryFn: () => fetchRole(roleId) });
  const role = query.data;

  const granted = new Set(role?.permissions ?? []);
  const groups = catalog
    .map((group) => ({ ...group, permissions: group.permissions.filter((permission) => granted.has(permission.name)) }))
    .filter((group) => group.permissions.length > 0);

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={role?.name ?? 'Role'}
      description={role ? `${role.permissions.length} permissions · ${role.userCount} user(s)` : undefined}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
          {canEdit && role && (
            <Button size="sm" onClick={() => onEdit(role)}>
              <Pencil className="size-4" aria-hidden="true" />
              Edit permissions
            </Button>
          )}
        </>
      }
    >
      {query.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-12 animate-pulse rounded-md bg-slate-100" />
          ))}
        </div>
      ) : query.isError ? (
        <Alert variant="error">{parseApiError(query.error, 'Could not load this role.').message}</Alert>
      ) : (
        <div className="space-y-5">
          {role.description && <p className="text-sm text-slate-600">{role.description}</p>}

          <section>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Granted permissions</h3>
            {groups.length === 0 ? (
              <p className="text-sm text-slate-500">This role has no permissions yet.</p>
            ) : (
              <dl className="grid gap-2 sm:grid-cols-2">
                {groups.map((group) => (
                  <div key={group.module} className="rounded-md border border-slate-200 p-2.5">
                    <dt className="text-xs font-semibold text-slate-800">
                      {group.finance && <span className="text-slate-400">Finance · </span>}
                      {moduleLabel(group.module)}
                    </dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1">
                      {group.permissions.map((permission) => (
                        <Tag key={permission.name} className="capitalize">
                          {actionLabel(permission.action)}
                        </Tag>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Assigned users</h3>
            {role.users.length === 0 ? (
              <p className="text-sm text-slate-500">Nobody has this role.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
                {role.users.map((user) => (
                  <li key={user.id} className="flex items-center gap-3 px-3 py-2">
                    <Avatar name={user.name} src={user.avatar} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                    {user.isAdmin && <Tag color="purple">Super admin</Tag>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}