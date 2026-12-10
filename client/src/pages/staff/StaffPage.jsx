import { useCallback, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, UserPlus, Users } from 'lucide-react';
import { ROLES_KEY, fetchRoles } from '@/api/roles';
import {
  STAFF_KEY,
  createStaffPasswordLink,
  deleteStaffAccount,
  fetchStaff,
  revokeStaffAccess,
  setStaffSuperAdmin,
} from '@/api/staff';
import InviteStaffModal from '@/components/staff/InviteStaffModal';
import PasswordLinkDialog from '@/components/staff/PasswordLinkDialog';
import StaffProfileModal from '@/components/staff/StaffProfileModal';
import StaffRoleModal from '@/components/staff/StaffRoleModal';
import StaffTable from '@/components/staff/StaffTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/TableParts';
import { PAGE_SIZES } from '@/config/orders';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const EMPTY = [];

/** Actions that only need a confirmation before they run. */
const CONFIRMED_ACTIONS = {
  'password-link': {
    title: () => 'Create a password link?',
    message: (m) =>
      m.isAdmin
        ? `A one-time link will be emailed to ${m.email}. Any earlier link stops working.`
        : `A one-time link for ${m.email} will be created. Any earlier link stops working.`,
    confirmLabel: () => 'Create link',
    danger: () => false,
    run: (m) => createStaffPasswordLink(m.id),
    failure: 'Could not create the password link.',
  },
  'super-admin': {
    title: (m) => (m.isAdmin ? 'Revoke super admin?' : 'Make super admin?'),
    message: (m) =>
      m.isAdmin
        ? `${m.name} keeps their role but loses full access and staff management.`
        : `${m.name} will get full access to everything, including staff management.`,
    confirmLabel: (m) => (m.isAdmin ? 'Revoke' : 'Make super admin'),
    danger: (m) => m.isAdmin,
    run: (m) => setStaffSuperAdmin(m.id, !m.isAdmin),
    success: (m) => (m.isAdmin ? `${m.name} is no longer a super admin.` : `${m.name} is now a super admin.`),
    failure: 'Could not update super admin status.',
  },
  revoke: {
    title: () => 'Remove staff access?',
    message: (m) => `${m.name} loses every role and permission and becomes a regular customer. Their orders and history are kept.`,
    confirmLabel: () => 'Remove access',
    danger: () => true,
    run: (m) => revokeStaffAccess(m.id),
    success: (m) => `${m.name} is no longer staff.`,
    failure: 'Could not remove access.',
  },
  delete: {
    title: () => 'Delete account permanently?',
    message: (m) =>
      `The account of ${m.name} (${m.email}) will be deleted. This cannot be undone. Accounts with orders cannot be deleted; use "Remove access" instead.`,
    confirmLabel: () => 'Delete account',
    danger: () => true,
    run: (m) => deleteStaffAccount(m.id),
    success: (m) => `${m.name}'s account was permanently deleted.`,
    failure: 'Could not delete the account.',
  },
};

export default function StaffPage() {
  usePageTitle('Staff & Roles');

  const { user } = useAuth();
  const canManage = Boolean(user?.isSuperAdmin);
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZES[0]);

  const [inviting, setInviting] = useState(false);
  const [editor, setEditor] = useState(null); // { kind: 'profile' | 'role', member }
  const [confirm, setConfirm] = useState(null); // { kind, member }
  const [linkResult, setLinkResult] = useState(null);

  const params = useMemo(() => ({ page, limit, search: search || undefined }), [page, limit, search]);

  const listQuery = useQuery({
    queryKey: [...STAFF_KEY, params],
    queryFn: () => fetchStaff(params),
    placeholderData: keepPreviousData,
  });

  // Only super admins can assign roles, so only they need the role list.
  const rolesQuery = useQuery({ queryKey: ROLES_KEY, queryFn: fetchRoles, enabled: canManage });
  const roles = rolesQuery.data ?? EMPTY;

  const actionMutation = useMutation({
    mutationFn: ({ kind, member }) => CONFIRMED_ACTIONS[kind].run(member),
    onSuccess: (result, { kind, member }) => {
      queryClient.invalidateQueries({ queryKey: STAFF_KEY });
      if (kind === 'password-link') setLinkResult(result);
      else toast.success(CONFIRMED_ACTIONS[kind].success(member));
      setConfirm(null);
    },
    onError: (error, { kind }) => {
      toast.error(parseApiError(error, CONFIRMED_ACTIONS[kind].failure).message);
      setConfirm(null);
    },
  });

  const items = listQuery.data?.items ?? EMPTY;
  const meta = listQuery.data?.meta;

  const commitSearch = useCallback((value) => {
    setSearch(value);
    setPage(1);
  }, []);

  useEffect(() => {
    if (meta && page > meta.totalPages) setPage(meta.totalPages);
  }, [meta, page]);

  const goToPage = (next) => {
    setPage(next);
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onAction = (kind, member) => {
    if (kind === 'profile' || kind === 'role') setEditor({ kind, member });
    else setConfirm({ kind, member });
  };

  const confirmConfig = confirm ? CONFIRMED_ACTIONS[confirm.kind] : null;

  return (
    <div className="space-y-3">
      <PageHeader
        title="Staff & Roles"
        subtitle={
          meta
            ? `${formatNumber(meta.total)} staff member${meta.total === 1 ? '' : 's'}${search ? ' match your search' : ''}.${canManage ? '' : ' Only super admins can make changes.'}`
            : 'Accounts that can sign in to the admin panel.'
        }
      >
        <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()} disabled={listQuery.isFetching} aria-label="Refresh staff">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>

        {canManage && (
          <Button size="sm" onClick={() => setInviting(true)} disabled={!rolesQuery.data}>
            <UserPlus className="size-4" aria-hidden="true" />
            Invite staff
          </Button>
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={search} onCommit={commitSearch} placeholder="Search by name, email or phone…" />
      </div>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load staff.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!listQuery.isPending && items.length === 0 ? (
            <EmptyState
              icon={Users}
              title={search ? 'No staff match this search' : 'No staff members yet'}
              text={search ? 'Try another name or email.' : 'Invite someone to give them access to the admin panel.'}
            >
              {search ? (
                <Button variant="secondary" size="sm" onClick={() => commitSearch('')}>
                  Clear search
                </Button>
              ) : (
                canManage && (
                  <Button size="sm" onClick={() => setInviting(true)} disabled={!rolesQuery.data}>
                    <UserPlus className="size-4" aria-hidden="true" />
                    Invite staff
                  </Button>
                )
              )}
            </EmptyState>
          ) : (
            <>
              <StaffTable
                staff={items}
                loading={listQuery.isPending}
                dimmed={listQuery.isPlaceholderData}
                currentUserId={user?.id}
                canManage={canManage}
                onAction={onAction}
              />

              {meta && (
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={limit}
                  onPage={goToPage}
                  onLimit={(next) => {
                    setLimit(next);
                    setPage(1);
                  }}
                />
              )}
            </>
          )}
        </div>
      )}

      {inviting && (
        <InviteStaffModal
          roles={roles}
          onClose={() => setInviting(false)}
          onInvited={(result) => {
            setInviting(false);
            if (result.created) {
              setLinkResult({ name: result.staff.name, email: result.staff.email, link: result.link, emailSent: result.emailSent });
            }
          }}
        />
      )}

      {editor?.kind === 'profile' && (
        <StaffProfileModal key={editor.member.id} member={editor.member} onClose={() => setEditor(null)} />
      )}

      {editor?.kind === 'role' && (
        <StaffRoleModal key={editor.member.id} member={editor.member} roles={roles} onClose={() => setEditor(null)} />
      )}

      {linkResult && <PasswordLinkDialog result={linkResult} onClose={() => setLinkResult(null)} />}

      <ConfirmDialog
        open={Boolean(confirm)}
        danger={confirm ? confirmConfig.danger(confirm.member) : false}
        loading={actionMutation.isPending}
        title={confirm ? confirmConfig.title(confirm.member) : ''}
        message={confirm ? confirmConfig.message(confirm.member) : ''}
        confirmLabel={confirm ? confirmConfig.confirmLabel(confirm.member) : 'Confirm'}
        onClose={() => setConfirm(null)}
        onConfirm={() => actionMutation.mutate(confirm)}
      />
    </div>
  );
}