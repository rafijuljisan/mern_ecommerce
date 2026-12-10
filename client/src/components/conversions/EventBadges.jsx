import { EVENT_PLATFORMS, EVENT_STATUS } from '@/config/conversionEvents';
import { cn } from '@/lib/utils';

export function StatusBadge({ status }) {
  const style = EVENT_STATUS[status] ?? { label: status, pill: 'bg-slate-100 text-slate-700 ring-slate-500/20' };

  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        style.pill
      )}
    >
      {style.label}
    </span>
  );
}

export function PlatformBadge({ platform }) {
  const style = EVENT_PLATFORMS[platform] ?? { label: platform, badge: 'bg-slate-100 text-slate-700' };

  return (
    <span className={cn('rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide', style.badge)}>
      {style.label}
    </span>
  );
}