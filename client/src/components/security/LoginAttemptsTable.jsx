import { SkeletonRows, Th } from '@/components/ui/TableParts';
import Tag from '@/components/ui/Tag';
import { formatDhakaDateTime } from '@/config/staff';
import { cn } from '@/lib/utils';

const STATUS_COLOR = { success: 'green', failed: 'red', locked: 'amber' };

export default function LoginAttemptsTable({ attempts, loading, dimmed }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[900px] text-left text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            <Th>Date</Th>
            <Th>Email</Th>
            <Th>User</Th>
            <Th>IP address</Th>
            <Th>Status</Th>
            <Th>Reason</Th>
            <Th>Device</Th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={7} />
          ) : (
            attempts.map((attempt) => (
              <tr key={attempt.id} className="transition-colors hover:bg-slate-50">
                <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDhakaDateTime(attempt.createdAt)}</td>
                <td className="max-w-56 truncate px-3 py-2 text-slate-900" title={attempt.email}>
                  {attempt.email}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-700">{attempt.user?.name ?? <span className="text-slate-300">—</span>}</td>
                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-slate-600">{attempt.ip ?? '—'}</td>
                <td className="px-3 py-2">
                  <Tag color={STATUS_COLOR[attempt.status]} className="capitalize">
                    {attempt.status}
                  </Tag>
                </td>
                <td className="px-3 py-2 capitalize text-slate-600">{attempt.reason ? attempt.reason.replace(/_/g, ' ') : '—'}</td>
                <td className="max-w-56 px-3 py-2 text-xs text-slate-600" title={attempt.userAgent ?? undefined}>
                  <span className="flex items-center gap-1.5">
                    <span className="truncate">{attempt.device ?? '—'}</span>
                    {attempt.channel === 'mobile' && <Tag color="blue">App</Tag>}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}