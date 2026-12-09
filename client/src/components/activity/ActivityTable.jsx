import { cn } from '@/lib/utils';
import ChangeRows from './ChangeRows';

const EVENT_TONE = {
  created: 'text-green-600',
  updated: 'text-blue-600',
  deleted: 'text-red-600',
};

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function Changes({ changes }) {
  const hasOld = changes.old.length > 0;
  const hasNew = changes.new.length > 0;

  if (hasOld && hasNew) {
    return (
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <ChangeRows tone="old" title="Old values" rows={changes.old} />
        <ChangeRows tone="new" title="New values" rows={changes.new} />
      </div>
    );
  }
  if (hasNew) return <ChangeRows tone="new" rows={changes.new} />;
  if (hasOld) return <ChangeRows tone="old" rows={changes.old} />;
  if (changes.details.length > 0) return <ChangeRows rows={changes.details} />;

  return <span className="text-slate-400">-</span>;
}

function SkeletonRows() {
  return Array.from({ length: 6 }, (_, index) => (
    <tr key={index} className="animate-pulse">
      {[24, 28, 40, 56].map((width) => (
        <td key={width} className="px-4 py-4">
          <div className="h-4 rounded bg-slate-100" style={{ width: `${width * 3}px`, maxWidth: '100%' }} />
        </td>
      ))}
    </tr>
  ));
}

const headClass = 'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500';

export default function ActivityTable({ activities, loading = false, dimmed = false }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('min-w-full divide-y divide-slate-200 text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="bg-slate-50">
          <tr>
            <th className={headClass}>Timestamp</th>
            <th className={headClass}>User</th>
            <th className={headClass}>Action &amp; Item</th>
            <th className={headClass}>Changes (Old vs. New)</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows />
          ) : (
            activities.map((activity) => {
              const created = new Date(activity.createdAt);

              return (
                <tr key={activity.id} className="align-top hover:bg-slate-50/60">
                  <td className="whitespace-nowrap px-4 py-4">
                    <p className="font-medium text-slate-700">{dateFormat.format(created)}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{timeFormat.format(created)}</p>
                  </td>

                  <td className="whitespace-nowrap px-4 py-4">
                    {activity.causer ? (
                      <p className="font-semibold text-slate-900">{activity.causer.name}</p>
                    ) : (
                      <p className="italic text-slate-400">System</p>
                    )}
                    {activity.ip && <p className="mt-0.5 text-xs text-slate-400">{activity.ip}</p>}
                  </td>

                  <td className="px-4 py-4">
                    <p className={cn('text-xs font-black tracking-wide', EVENT_TONE[activity.event] ?? 'text-slate-600')}>
                      {activity.eventLabel}
                    </p>

                    {activity.subject && (
                      <p className="mt-1 break-words text-sm font-semibold text-primary-600">
                        {activity.subject.type} <span className="font-medium text-slate-700">{activity.subject.name}</span>
                      </p>
                    )}

                    {activity.note && <p className="mt-1 break-words text-xs text-slate-500">{activity.note}</p>}

                    <p className="mt-1 text-[11px] text-slate-400">{activity.logLabel}</p>
                  </td>

                  <td className="min-w-[22rem] px-4 py-4">
                    <Changes changes={activity.changes} />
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