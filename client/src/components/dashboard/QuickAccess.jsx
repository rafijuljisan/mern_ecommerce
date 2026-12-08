import { Link } from 'react-router-dom';
import { QUICK_ACCESS, TONES } from '@/config/quickAccess';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

export default function QuickAccess() {
  const { can } = useAuth();
  const tiles = QUICK_ACCESS.filter((tile) => can(tile.can));

  if (tiles.length === 0) return null;

  return (
    <section aria-labelledby="quick-access-title">
      <h2 id="quick-access-title" className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
        Quick access
      </h2>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-9">
        {tiles.map(({ label, to, icon: Icon, tone }) => (
          <Link
            key={to}
            to={to}
            className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md"
          >
            <span className={cn('flex size-10 items-center justify-center rounded-xl', TONES[tone] ?? TONES.slate)}>
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-semibold leading-tight text-slate-700 group-hover:text-primary-700">{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}