import { cn } from '@/lib/utils';

const TONES = {
  old: 'border-red-100 bg-red-50',
  new: 'border-green-100 bg-green-50',
  neutral: 'border-slate-100 bg-slate-50',
};

/** One box of "Label: value" lines. A null value is shown as "None". */
export default function ChangeRows({ rows = [], tone = 'neutral', title }) {
  return (
    <div className="min-w-0">
      {title && <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">{title}</p>}

      <div className={cn('space-y-1.5 rounded-lg border px-3 py-2.5 text-xs text-slate-700', TONES[tone] ?? TONES.neutral)}>
        {rows.map((row) => (
          <p key={row.label} className="break-words">
            <span className="font-semibold text-slate-900">{row.label}:</span>{' '}
            {row.value === null ? <span className="italic text-slate-400">None</span> : <span>{row.value}</span>}
          </p>
        ))}
      </div>
    </div>
  );
}