import useMoney from '@/hooks/useMoney';
import { indexQuote, localKey } from '@/lib/checkout';

/** Compact read-only list of what is being ordered: photo, name, quantity and line total. */
export default function CheckoutSummary({ lines, quote }) {
  const money = useMoney();
  const priced = indexQuote(quote.data);

  return (
    <ul className="space-y-3">
      {lines.map((line) => {
        const row = priced.get(localKey(line));
        const ok = !row || row.status === 'ok';
        const total = row && ok ? row.lineTotal : line.price * line.quantity;
        const image = row?.image ?? line.image;

        return (
          <li key={localKey(line)} className="flex items-center gap-3">
            <span className="relative shrink-0">
              {image ? (
                <img src={image} alt="" className="size-12 rounded-control border border-line object-cover" loading="lazy" />
              ) : (
                <span className="block size-12 rounded-control border border-line bg-sunken" />
              )}
              <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-ink px-1 text-[0.6875rem] font-bold leading-5 text-bg">
                {line.quantity}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{line.name || row?.name}</span>
              {(row?.variantName ?? line.variantLabel) && (
                <span className="block truncate text-xs text-ink-faint">{row?.variantName ?? line.variantLabel}</span>
              )}
              {!ok && <span className="block text-xs text-danger">{row.messages[0]}</span>}
            </span>
            <span className="shrink-0 text-sm font-semibold tabular-nums">{ok ? money(total) : '—'}</span>
          </li>
        );
      })}
    </ul>
  );
}
