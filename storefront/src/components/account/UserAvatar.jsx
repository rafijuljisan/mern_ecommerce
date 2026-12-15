import { assetUrl } from '@/lib/assets';
import { cn } from '@/lib/utils';

/** Customer photo, or their initial on the accent colour when they have none. */
export default function UserAvatar({ user, className }) {
  const src = assetUrl(user?.avatar, 'thumb');
  const initial = (user?.name ?? '?').trim().charAt(0).toUpperCase() || '?';

  return src ? (
    <img src={src} alt="" className={cn('size-14 shrink-0 rounded-full border border-line object-cover', className)} />
  ) : (
    <span
      aria-hidden="true"
      className={cn('grid size-14 shrink-0 place-items-center rounded-full bg-accent-100 text-xl font-extrabold text-accent-ink', className)}
    >
      {initial}
    </span>
  );
}
