import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { productSearchKey, searchFormProducts } from '@/api/orderCreate';
import { formatMoney } from '@/lib/format';

/** Search box + result list for adding a product to an order. onPick(product). */
export default function ProductPicker({ onPick }) {
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const query = useQuery({
    queryKey: productSearchKey(term),
    queryFn: () => searchFormProducts(term),
    enabled: open,
    staleTime: 30_000,
  });

  const pick = (product) => {
    onPick(product);
    setText('');
    setTerm('');
    setOpen(false);
  };

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        placeholder="Search a product to add…"
        aria-label="Search products"
        className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
      />

      {open && (
        // preventDefault keeps the input focused, so a click on a result is not lost to onBlur.
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {query.isPending && <p className="px-3 py-2.5 text-sm text-slate-500">Searching…</p>}
          {query.isError && <p className="px-3 py-2.5 text-sm text-red-600">Could not search products.</p>}
          {query.data?.length === 0 && <p className="px-3 py-2.5 text-sm text-slate-500">No active products found.</p>}

          {query.data?.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => pick(product)}
              className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-slate-50"
            >
              {product.image ? (
                <img src={product.image} alt="" className="size-9 shrink-0 rounded-md object-cover" />
              ) : (
                <span className="size-9 shrink-0 rounded-md bg-slate-100" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-slate-900">{product.name}</span>
                {product.isFreeShipping && <span className="text-[11px] text-emerald-600">Free shipping</span>}
              </span>
              <span className="shrink-0 text-sm font-semibold text-slate-700">{formatMoney(product.price)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}