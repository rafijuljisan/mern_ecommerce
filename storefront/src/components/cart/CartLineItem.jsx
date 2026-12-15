import { Link } from 'react-router-dom';
import { AlertTriangle, Minus, Plus, Trash2 } from 'lucide-react';
import useLanguage from '@/hooks/useLanguage';
import useMoney from '@/hooks/useMoney';
import { MAX_LINE_QTY } from '@/lib/cart';
import { localKey } from '@/lib/checkout';
import { cn } from '@/lib/utils';

/**
 * One cart row. `line` is the browser cart line; `priced` is the same line from the server quote
 * (current price, stock warnings). Prices shown are the server's whenever it has answered.
 */
export default function CartLineItem({ line, priced, compact = false, onQuantity, onRemove }) {
  const { t } = useLanguage();
  const money = useMoney();
  const key = localKey(line);

  const ok = !priced || priced.status === 'ok';
  const unit = priced && ok ? priced.unitPrice : line.price;
  const total = priced && ok ? priced.lineTotal : unit * line.quantity;
  const image = priced?.image ?? line.image;
  const variant = priced?.variantName ?? line.variantLabel;
  const size = compact ? 'size-16' : 'size-20 sm:size-24';

  return (
    <div className="flex items-start gap-3">
      <Link to={`/shop/${line.slug}`} className={cn('shrink-0 overflow-hidden rounded-control border border-line bg-sunken', size)} tabIndex={-1} aria-hidden="true">
        {image && <img src={image} alt="" className="size-full object-cover" loading="lazy" />}
      </Link>

      <div className="min-w-0 flex-1">
        <Link to={`/shop/${line.slug}`} className="block truncate text-sm font-semibold hover:text-accent-ink">
          {line.name || priced?.name}
        </Link>
        {variant && <p className="truncate text-xs text-ink-faint">{variant}</p>}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <div className="co-qty" role="group" aria-label={t('qty_of', { name: line.name })}>
            <button type="button" onClick={() => onQuantity(key, line.quantity - 1)} disabled={line.quantity <= 1} aria-label={t('qty_decrease')}>
              <Minus className="size-3.5" aria-hidden="true" />
            </button>
            <span aria-live="polite">{line.quantity}</span>
            <button type="button" onClick={() => onQuantity(key, line.quantity + 1)} disabled={line.quantity >= MAX_LINE_QTY} aria-label={t('qty_increase')}>
              <Plus className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <span className="text-xs text-ink-soft">× {money(unit)}</span>
        </div>

        {priced?.messages?.length > 0 && (
          <ul className="mt-2 space-y-0.5">
            {priced.messages.map((message) => (
              <li key={message} className={cn('flex items-start gap-1.5 text-xs', ok ? 'text-warn' : 'text-danger')}>
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                {message}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        <span className="text-sm font-bold tabular-nums">{ok ? money(total) : '—'}</span>
        <button type="button" onClick={() => onRemove(key)} aria-label={t('remove_item', { name: line.name })} className="text-ink-faint transition hover:text-danger">
          <Trash2 className="size-[1.125rem]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}