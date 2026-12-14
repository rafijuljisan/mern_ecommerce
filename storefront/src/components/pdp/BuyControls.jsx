import { Link } from 'react-router-dom';
import { Check, Minus, Plus, ShoppingBag, Zap } from 'lucide-react';
import { CART_PATH } from '@/config/navigation';
import useMoney from '@/hooks/useMoney';
import { MAX_LINE_QTY } from '@/lib/cart';
import { cn } from '@/lib/utils';

export function QuantityStepper({ value, onChange, min = 1, max = MAX_LINE_QTY, className }) {
  return (
    <div className={cn('pdp-qty', className)} role="group" aria-label="Quantity">
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease quantity">
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '') || min)}
        aria-label="Quantity"
      />
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Variant chips, grouped by attribute name. Renders nothing for products without variants. */
export function VariantPicker({ ctx, className }) {
  const { product, selection, selectVariant, purchase } = ctx;
  const money = useMoney();
  if (!selection.hasVariants) return null;

  const { groups, selected, selectedId } = selection;
  const error = purchase.errorKind === 'variant' ? purchase.error : '';

  return (
    <div className={cn('pdp-variants', error && 'is-invalid', className)}>
      {groups.map((group) => (
        <fieldset key={group.name} className="pdp-variants__group">
          <legend className="pdp-label">
            {group.name}
            {selected?.attributeName === group.name && <span className="pdp-label__value"> · {selected.attributeValue}</span>}
          </legend>
          <div className="pdp-variants__chips">
            {group.items.map((variant) => (
              <button
                key={variant.id}
                type="button"
                className={cn('pdp-chip', variant.id === selectedId && 'is-active', !variant.inStock && 'is-out')}
                aria-pressed={variant.id === selectedId}
                disabled={!variant.inStock}
                onClick={() => selectVariant(variant.id)}
              >
                {variant.attributeValue}
                {!product.flashActive && variant.price !== product.price && (
                  <span className="pdp-chip__delta">
                    ({variant.price > product.price ? '+' : '−'}
                    {money(Math.abs(variant.price - product.price))})
                  </span>
                )}
              </button>
            ))}
          </div>
        </fieldset>
      ))}

      {error && (
        <p className="pdp-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Quantity, Add to cart and Buy now. Both buttons share the stock / variant checks in usePurchase. */
export function PurchaseActions({ ctx, className }) {
  const { selection, purchase } = ctx;
  const stockError = purchase.errorKind === 'stock' ? purchase.error : '';

  return (
    <div className={cn('pdp-actions', className)}>
      {selection.isOut ? (
        <button type="button" className="sf-btn sf-btn--off sf-btn--lg sf-btn--block" disabled>
          Sold out
        </button>
      ) : (
        <>
          <QuantityStepper value={selection.quantity} onChange={selection.setQuantity} />
          <button type="button" className="sf-btn sf-btn--primary sf-btn--lg pdp-actions__cart" onClick={purchase.addToCart}>
            {purchase.added ? <Check className="size-5" aria-hidden="true" /> : <ShoppingBag className="size-5" aria-hidden="true" />}
            {purchase.added ? 'Added' : 'Add to cart'}
          </button>
          <button type="button" className="sf-btn sf-btn--ghost sf-btn--lg pdp-actions__buy" onClick={purchase.buyNow}>
            <Zap className="size-5" aria-hidden="true" />
            Buy now
          </button>
        </>
      )}

      <div className="pdp-actions__status" aria-live="polite">
        {purchase.added && (
          <Link to={CART_PATH} className="pdp-actions__view">
            Added to your cart. View cart →
          </Link>
        )}
        {stockError && (
          <p className="pdp-error" role="alert">
            {stockError}
          </p>
        )}
      </div>
    </div>
  );
}

/** Fixed bar above the bottom navigation on phones. */
export function StickyBuyBar({ ctx }) {
  const { product, selection, purchase } = ctx;
  const { selected, showRange, range, unitPrice, isOut } = selection;
  const money = useMoney();

  return (
    <div className="pdp-sticky-bar md:hidden">
      <div className="pdp-sticky-bar__info">
        <strong>{showRange ? `From ${money(range.min)}` : money(unitPrice)}</strong>
        <small>
          {product.name}
          {selected && ` · ${selected.attributeValue}`}
        </small>
      </div>
      <button type="button" className="sf-btn sf-btn--primary sf-btn--sm" onClick={purchase.buyNow} disabled={isOut}>
        {isOut ? 'Sold out' : 'Buy now'}
      </button>
    </div>
  );
}
