import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Loader2, Package, Search, X } from 'lucide-react';
import { PRODUCTS_KEY, fetchProducts } from '@/api/products';
import { cn } from '@/lib/utils';

const useDebounced = (value, delay = 300) => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
};

function Thumb({ src }) {
  return src ? (
    <img src={src} alt="" className="size-9 shrink-0 rounded object-cover" loading="lazy" />
  ) : (
    <span className="flex size-9 shrink-0 items-center justify-center rounded bg-slate-100 text-slate-300">
      <Package className="size-4" aria-hidden="true" />
    </span>
  );
}

/**
 * Search-as-you-type product picker. `value` is { id, name, image } or null.
 * Shows the chosen product as a card with a "Change" button, so it is obvious what the review belongs to.
 */
export default function ProductSelect({ value, onChange, error, id, disabled = false }) {
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const search = useDebounced(text.trim());

  const params = { search: search || undefined, limit: 8, sort: 'createdAt', order: 'desc' };
  const query = useQuery({
    queryKey: [...PRODUCTS_KEY, 'picker', params],
    queryFn: () => fetchProducts(params),
    enabled: editing,
    staleTime: 30_000,
  });

  if (value && !editing) {
    return (
      <div className={cn('flex items-center gap-3 rounded-md border bg-slate-50 p-2', error ? 'border-red-400' : 'border-slate-200')}>
        <Thumb src={value.image} />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{value.name}</p>
        {!disabled && (
          <button type="button" onClick={() => setEditing(true)} className="shrink-0 rounded px-2 py-1 text-xs font-semibold text-primary-600 transition hover:bg-primary-50">
            Change
          </button>
        )}
      </div>
    );
  }

  const items = query.data?.items ?? [];

  return (
    <div className={cn('rounded-md border bg-white', error ? 'border-red-400' : 'border-slate-300')}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id={id}
          type="search"
          value={text}
          autoFocus={editing}
          onChange={(event) => {
            setText(event.target.value);
            setEditing(true);
          }}
          onFocus={() => setEditing(true)}
          placeholder="Search products by name, tag or SKU…"
          aria-label="Search products"
          aria-invalid={Boolean(error)}
          className="h-9 w-full rounded-md bg-transparent pl-8 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button type="button" onClick={() => { setEditing(false); setText(''); }} aria-label="Keep the current product" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700">
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {editing && (
        <ul className="max-h-60 overflow-y-auto border-t border-slate-100 py-1" role="listbox" aria-label="Products">
          {query.isPending ? (
            <li className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Searching…
            </li>
          ) : items.length === 0 ? (
            <li className="py-4 text-center text-xs text-slate-500">No products found.</li>
          ) : (
            items.map((product) => {
              const selected = value?.id === product.id;

              return (
                <li key={product.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange({ id: product.id, name: product.name, image: product.image });
                      setEditing(false);
                      setText('');
                    }}
                    className="flex w-full items-center gap-3 px-2.5 py-1.5 text-left transition hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
                  >
                    <Thumb src={product.image} />
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{product.name}</span>
                    {selected && <Check className="size-4 shrink-0 text-primary-600" aria-hidden="true" />}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
