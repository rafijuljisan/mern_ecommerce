import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';

export default function StatusPill({ label, color }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        statusStyle(color).pill
      )}
    >
      {label}
    </span>
  );
}