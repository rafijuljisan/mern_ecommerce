import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { PERMISSION_CATALOG_KEY, ROLES_KEY, deleteRole, fetchPermissionCatalog, fetchRoles, updateRole } from '@/api/roles';
import RoleDetailModal from '@/components/roles/RoleDetailModal';
import RoleFormModal from '@/components/roles/RoleFormModal';
import RolesTable from '@/components/roles/RolesTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/TableParts';
import { useAuth } from '@/hooks/useAuth';
import { useCrudActions } from '@/hooks/useCrudActions';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

const EMPTY = [];

function deleteMessage(role) {
  if (!role) return '';
  const base = `Role "${role.name}" will be permanently deleted.`;
  return role.userCount
    ? `${base} ${role.userCount} user(s) currently have it and will lose its access.`
    : base;
}

export default function RolesPage() {
  usePageTitle('Roles & Permissions');

  const { can } = useAuth();
  const canCreate = can('roles.create');
  const canEdit = can('roles.edit');
  const canDelete = can('roles.delete');

  const rolesQuery = useQuery({ queryKey: ROLES_KEY, queryFn: fetchRoles, placeholderData: keepPreviousData });
  const catalogQuery = useQuery({ queryKey: PERMISSION_CATALOG_KEY, queryFn: fetchPermissionCatalog, staleTime: Infinity });

  const actions = useCrudActions({ queryKey: ROLES_KEY, update: updateRole, remove: deleteRole, noun: 'role' });
  const [viewingId, setViewingId] = useState(null);

  const roles = rolesQuery.data ?? EMPTY;
  const catalog = catalogQuery.data ?? EMPTY;
  const catalogReady = Boolean(catalogQuery.data);

  const openEditor = (role) => {
    setViewingId(null);
    actions.openEditor(role ? { record: role } : {});
  };

  const loadError = (rolesQuery.isError && !rolesQuery.data) || catalogQuery.isError;

  return (
    <div className="space-y-3">
      <PageHeader
        title="Roles & Permissions"
        subtitle={
          rolesQuery.data
            ? `${roles.length} role${roles.length === 1 ? '' : 's'}. Super admins always have every permission.`
            : 'Manage access control for the admin panel.'
        }
      >
        <Button
          variant="secondary"
          size="sm"
          onClick={() => rolesQuery.refetch()}
          disabled={rolesQuery.isFetching}
          aria-label="Refresh roles"
        >
          <RefreshCw className={cn('size-4', rolesQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>

        {canCreate && (
          <Button size="sm" onClick={() => openEditor(null)} disabled={!catalogReady}>
            <Plus className="size-4" aria-hidden="true" />
            New role
          </Button>
        )}
      </PageHeader>

      {loadError ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(rolesQuery.error ?? catalogQuery.error, 'Could not load roles.').message}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                rolesQuery.refetch();
                catalogQuery.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!rolesQuery.isPending && roles.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No roles yet" text="Create a role to give staff members specific access.">
              {canCreate && (
                <Button size="sm" onClick={() => openEditor(null)} disabled={!catalogReady}>
                  <Plus className="size-4" aria-hidden="true" />
                  New role
                </Button>
              )}
            </EmptyState>
          ) : (
            <RolesTable
              roles={roles}
              loading={rolesQuery.isPending || catalogQuery.isPending}
              dimmed={rolesQuery.isPlaceholderData}
              canEdit={canEdit && catalogReady}
              canDelete={canDelete}
              onView={(role) => setViewingId(role.id)}
              onEdit={(role) => openEditor(role)}
              onDelete={actions.askDelete}
            />
          )}
        </div>
      )}

      {viewingId && catalogReady && (
        <RoleDetailModal
          roleId={viewingId}
          catalog={catalog}
          canEdit={canEdit}
          onEdit={(role) => openEditor(role)}
          onClose={() => setViewingId(null)}
        />
      )}

      {actions.editor && catalogReady && (
        <RoleFormModal key={actions.editor.record?.id ?? 'new'} role={actions.editor.record} catalog={catalog} onClose={actions.closeEditor} />
      )}

      <ConfirmDialog
        open={Boolean(actions.confirm)}
        danger
        loading={actions.deleting}
        title="Delete role?"
        message={deleteMessage(actions.confirm)}
        confirmLabel="Delete"
        onClose={actions.closeConfirm}
        onConfirm={actions.confirmDelete}
      />
    </div>
  );
}