import { TONE_CLASSES, statusTone } from '@/config/tracking';
import { cn } from '@/lib/utils';

/** Small coloured pill with the customer-facing status label. */
export default function StatusBadge({ status, label, className }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-pill px-2.5 py-1 text-[11px] font-bold',
        TONE_CLASSES[statusTone(status)],
        className
      )}
    >
      {label}
    </span>
  );
}