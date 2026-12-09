import { ORDER_STATUSES } from '@/config/orders';
import { formatNumber } from '@/lib/format';
import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';

export default function OrderStatusTabs({ stats, active, onSelect }) {
  const tabs = [
    { key: 'all', label: 'All', count: stats?.total },
    ...ORDER_STATUSES.map((status) => ({
      key: status.key,
      label: status.label,
      color: status.color,
      count: stats?.byStatus?.[status.key],
    })),
    { key: 'flagged', label: 'Flagged', color: 'red', count: stats?.flagged },
  ];

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0" role="tablist" aria-label="Order status">
      <div className="flex w-max gap-1.5">
        {tabs.map(({ key, label, color, count }) => {
          const selected = active === key;

          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelect(key)}
              className={cn(
                'inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition',
                selected
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              {color && <span className={cn('size-2 rounded-full', statusStyle(color).bar)} aria-hidden="true" />}
              {label}
              {count !== undefined && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none',
                    selected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  )}
                >
                  {formatNumber(count)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}