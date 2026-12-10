import { useMemo } from 'react';
import { Checkbox } from '@/components/ui/fields';
import { cn } from '@/lib/utils';

/** "finance_investor_distributions" → "Investor distributions", "shipping-zone" → "Shipping zone". */
export function moduleLabel(module) {
  const text = module.replace(/^finance_/, '').replace(/[_-]+/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const actionLabel = (action) => action.replace(/[_-]+/g, ' ');

const SECTIONS = [
  { key: 'store', title: 'Store', test: (group) => !group.finance },
  { key: 'finance', title: 'Finance', test: (group) => group.finance },
];

function ModuleCard({ group, selected, onSet }) {
  const names = group.permissions.map((permission) => permission.name);
  const count = names.filter((name) => selected.has(name)).length;
  const allOn = count === names.length;

  return (
    <div className={cn('rounded-md border p-3 transition-colors', count ? 'border-primary-200 bg-primary-50/40' : 'border-slate-200')}>
      <label className="flex cursor-pointer items-center gap-2">
        <Checkbox checked={allOn} indeterminate={count > 0 && !allOn} onChange={() => onSet(names, !allOn)} />
        <span className="flex-1 text-sm font-semibold text-slate-800">{moduleLabel(group.module)}</span>
        <span className="text-[11px] tabular-nums text-slate-400">
          {count}/{names.length}
        </span>
      </label>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 pl-6">
        {group.permissions.map((permission) => (
          <label key={permission.name} className="flex cursor-pointer items-center gap-1.5 text-xs capitalize text-slate-600">
            <Checkbox checked={selected.has(permission.name)} onChange={(event) => onSet([permission.name], event.target.checked)} />
            {actionLabel(permission.action)}
          </label>
        ))}
      </div>
    </div>
  );
}

/** Module-by-module checkbox grid. `value` and `onChange` use arrays of permission names. */
export default function PermissionMatrix({ catalog, value, onChange, disabled = false }) {
  const selected = useMemo(() => new Set(value), [value]);
  const all = useMemo(() => catalog.flatMap((group) => group.permissions.map((permission) => permission.name)), [catalog]);
  const count = all.filter((name) => selected.has(name)).length;

  const setMany = (names, on) => {
    const next = new Set(selected);
    for (const name of names) {
      if (on) next.add(name);
      else next.delete(name);
    }
    onChange(all.filter((name) => next.has(name))); // catalogue order, unknown keys dropped
  };

  return (
    <fieldset disabled={disabled} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          <span className="font-semibold text-slate-800">{count}</span> of {all.length} permissions selected
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={() => setMany(all, true)} className="text-xs font-semibold text-primary-600 transition hover:text-primary-800">
            Select all
          </button>
          <button type="button" onClick={() => setMany(all, false)} className="text-xs font-semibold text-red-600 transition hover:text-red-700">
            Clear all
          </button>
        </div>
      </div>

      {SECTIONS.map((section) => {
        const groups = catalog.filter(section.test);
        if (groups.length === 0) return null;

        return (
          <section key={section.key}>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">{section.title}</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {groups.map((group) => (
                <ModuleCard key={group.module} group={group} selected={selected} onSet={setMany} />
              ))}
            </div>
          </section>
        );
      })}
    </fieldset>
  );
}