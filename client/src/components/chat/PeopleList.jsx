import Avatar from '@/components/ui/Avatar';

/**
 * Pick-a-person list. With `selected` (a Set of ids) rows show a checkbox (multi-select);
 * without it a row is a plain button (pick one).
 */
export default function PeopleList({ people, selected, onToggle, loading }) {
  if (loading) return <p className="py-6 text-center text-sm text-slate-400">Loading…</p>;
  if (!people.length) return <p className="py-6 text-center text-sm text-slate-400">No one found.</p>;

  return (
    <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
      {people.map((person) => (
        <li key={person.id}>
          <button
            type="button"
            onClick={() => onToggle(person)}
            className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition hover:bg-slate-50"
          >
            <Avatar name={person.name} size="sm" />
            <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{person.name}</span>
            {selected && (
              <input
                type="checkbox"
                checked={selected.has(person.id)}
                readOnly
                tabIndex={-1}
                className="size-4 rounded border-slate-300 text-primary-600"
              />
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}