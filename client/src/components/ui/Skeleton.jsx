import { cn } from '@/lib/utils';

/** Loading placeholder with a soft light sweep (static when the person prefers reduced motion). */
export default function Skeleton({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-sm bg-slate-100 bg-[linear-gradient(90deg,#eef1f5_0%,#f8fafc_50%,#eef1f5_100%)] bg-[length:200%_100%]',
        'motion-safe:animate-shimmer',
        className
      )}
    />
  );
}