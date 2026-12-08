import { cn } from '@/lib/utils';

export default function SectionNav({ sections, activeId, searching, dirtyBySection, errorSections, onSelect }) {
  const groups = [...new Set(sections.map((section) => section.group))];

  return (
    <nav aria-label="Settings sections" className="lg:sticky lg:top-6 lg:w-60 lg:shrink-0">
      <div className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:gap-0 lg:overflow-visible lg:pb-0">
        {groups.map((group) => (
          <div key={group} className="flex gap-1 lg:block lg:space-y-0.5 lg:pb-3">
            <p className="hidden px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 lg:block">
              {group}
            </p>

            {sections
              .filter((section) => section.group === group)
              .map((section) => {
                const Icon = section.icon;
                const active = !searching && section.id === activeId;
                const dirty = dirtyBySection[section.id] ?? 0;
                const hasError = errorSections.has(section.id);

                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => onSelect(section.id)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition lg:w-full',
                      active
                        ? 'bg-white text-primary-700 shadow-sm ring-1 ring-slate-200'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    )}
                  >
                    <Icon className={cn('size-[18px] shrink-0', active ? 'text-primary-600' : 'text-slate-400')} aria-hidden="true" />
                    <span className="flex-1 truncate text-left">{section.label}</span>

                    {hasError ? (
                      <span className="size-2 shrink-0 rounded-full bg-red-500" title="Needs attention" />
                    ) : dirty > 0 ? (
                      <span className="size-2 shrink-0 rounded-full bg-amber-500" title={`${dirty} unsaved`} />
                    ) : null}
                  </button>
                );
              })}
          </div>
        ))}
      </div>
    </nav>
  );
}