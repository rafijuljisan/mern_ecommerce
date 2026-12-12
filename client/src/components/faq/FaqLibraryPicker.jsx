import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BookOpen, Check } from 'lucide-react';
import { FAQ_LIBRARY_KEY, fetchFaqLibrary } from '@/api/faqLibrary';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import SearchInput from '@/components/ui/SearchInput';
import Tag from '@/components/ui/Tag';
import { Checkbox } from '@/components/ui/fields';
import { useAuth } from '@/hooks/useAuth';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

const LIMIT = 50;

/**
 * Pick entries from the FAQ library and copy them into the product form.
 * `existingIds` are the library entries the product already has: shown as "Added" and not selectable.
 * Mount only while open: the selection starts empty.
 */
export default function FaqLibraryPicker({ existingIds, onImport, onClose }) {
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState(() => new Map()); // id -> entry, kept across searches

  const params = useMemo(() => ({ search: search || undefined, limit: LIMIT }), [search]);
  const query = useQuery({
    queryKey: [...FAQ_LIBRARY_KEY, 'picker', params],
    queryFn: () => fetchFaqLibrary(params),
    placeholderData: keepPreviousData,
  });

  const items = query.data?.items ?? [];
  const total = query.data?.meta?.total ?? 0;
  const commitSearch = useCallback((value) => setSearch(value), []);

  const toggle = (entry) =>
    setPicked((current) => {
      const next = new Map(current);
      if (!next.delete(entry.id)) next.set(entry.id, entry);
      return next;
    });

  const confirm = () => {
    onImport([...picked.values()]);
    onClose();
  };

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title="Add from FAQ library"
      description="The text is copied into this product, so you can still edit it here."
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" disabled={picked.size === 0} onClick={confirm}>
            {picked.size === 0 ? 'Add selected' : `Add ${picked.size} FAQ${picked.size === 1 ? '' : 's'}`}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <SearchInput value={search} onCommit={commitSearch} placeholder="Search questions and answers…" />

        {query.isError && !query.data ? (
          <Alert variant="error">{parseApiError(query.error, 'Could not load the FAQ library.').message}</Alert>
        ) : query.isPending ? (
          <div className="space-y-2" aria-busy="true">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-md bg-slate-100" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-8 text-center">
            <BookOpen className="size-8 text-slate-300" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-700">{search ? 'No FAQs match your search' : 'The FAQ library is empty'}</p>
            {!search && can('dashboard.view') && (
              <Link to="/faq-library" className="text-xs font-semibold text-primary-600 hover:text-primary-700">
                Create FAQs in the library
              </Link>
            )}
          </div>
        ) : (
          <ul className={cn('divide-y divide-slate-100 overflow-hidden rounded-md border border-slate-200 transition-opacity', query.isPlaceholderData && 'opacity-60')}>
            {items.map((entry) => {
              const added = existingIds.has(entry.id);
              const checked = picked.has(entry.id);

              return (
                <li key={entry.id}>
                  <label className={cn('flex items-start gap-3 px-3 py-2.5', added ? 'cursor-not-allowed bg-slate-50' : 'cursor-pointer hover:bg-slate-50', checked && 'bg-primary-50/50')}>
                    <Checkbox className="mt-0.5" checked={checked || added} disabled={added} onChange={() => toggle(entry)} aria-label={entry.question} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn('truncate text-sm font-semibold', added ? 'text-slate-400' : 'text-slate-800')}>{entry.question}</span>
                        {added && (
                          <Tag color="green">
                            <Check className="size-3" aria-hidden="true" />
                            Added
                          </Tag>
                        )}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-slate-500">{entry.answer}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        {total > LIMIT && <p className="text-center text-xs text-slate-500">Showing the first {LIMIT} of {total}. Search to narrow the list.</p>}
      </div>
    </Modal>
  );
}
