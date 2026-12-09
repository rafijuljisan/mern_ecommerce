import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';

/** Small square-ish status label. `color` uses the keys from lib/status.js. */
export default function Tag({ color = 'gray', title, className, children }) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
        statusStyle(color).pill,
        className
      )}
    >
      {children}
    </span>
  );
}