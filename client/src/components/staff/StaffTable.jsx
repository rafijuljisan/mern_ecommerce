import { Crown, KeyRound, Pencil, ShieldCheck, Trash2, UserMinus } from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import RowMenu from '@/components/ui/RowMenu';
import { SkeletonRows, Th } from '@/components/ui/TableParts';
import Tag from '@/components/ui/Tag';
import { formatDhakaDate, formatDhakaDateTime } from '@/config/staff';
import { cn } from '@/lib/utils';

/** Same visibility rules as the Laravel staff.blade.php action buttons (the server enforces them too). */
function menuItems(member, currentUserId, onAction) {
  const self = member.id === currentUserId;
  const otherSuperAdmin = member.isAdmin && !self;
  const run = (kind) => () => onAction(kind, member);

  return [
    { label: 'Edit profile', icon: Pencil, onClick: run('profile'), hidden: otherSuperAdmin },
    { label: 'Change role', icon: ShieldCheck, onClick: run('role'), hidden: otherSuperAdmin },
    { label: 'Password link', icon: KeyRound, onClick: run('password-link') },
    {
      label: member.isAdmin ? 'Revoke super admin' : 'Make super admin',
      icon: Crown,
      onClick: run('super-admin'),
      hidden: self,
      separatorBefore: true,
    },
    { label: 'Remove access', icon: UserMinus, onClick: run('revoke'), danger: true, hidden: self || otherSuperAdmin },
    { label: 'Delete account', icon: Trash2, onClick: run('delete'), danger: true, hidden: self || otherSuperAdmin },
  ];
}

export default function StaffTable({ staff, loading, dimmed, currentUserId, canManage, onAction }) {
  const columns = canManage ? 6 : 5;

  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[820px] text-left text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            <Th>Member</Th>
            <Th>Role</Th>
            <Th>Access</Th>
            <Th>Security</Th>
            <Th>Joined</Th>
            {canManage && <Th className="w-12" />}
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={columns} />
          ) : (
            staff.map((member) => (
              <tr key={member.id} className="transition-colors hover:bg-slate-50">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-3">
                    <Avatar name={member.name} src={member.avatar} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate font-semibold text-slate-900">
                        {member.name}
                        {member.id === currentUserId && <Tag>You</Tag>}
                      </p>
                      <p className="truncate text-xs text-slate-500">{member.email}</p>
                    </div>
                  </div>
                </td>

                <td className="px-3 py-2">
                  {member.role ? (
                    <Tag className="capitalize">{member.role.name}</Tag>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                  {member.directPermissions > 0 && (
                    <span className="ml-1.5 text-[11px] text-slate-500">+{member.directPermissions} direct</span>
                  )}
                </td>

                <td className="px-3 py-2">
                  {member.isAdmin ? <Tag color="purple">Super admin</Tag> : <span className="text-xs text-slate-500">Staff</span>}
                </td>

                <td className="px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {member.twoFactorEnabled ? <Tag color="green">2FA on</Tag> : <span className="text-xs text-slate-400">No 2FA</span>}
                    {member.lockedUntil && (
                      <Tag color="red" title={`Locked until ${formatDhakaDateTime(member.lockedUntil)}`}>
                        Locked
                      </Tag>
                    )}
                  </div>
                </td>

                <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDhakaDate(member.createdAt)}</td>

                {canManage && (
                  <td className="px-3 py-2 text-right">
                    <RowMenu label={`Actions for ${member.name}`} items={menuItems(member, currentUserId, onAction)} />
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}