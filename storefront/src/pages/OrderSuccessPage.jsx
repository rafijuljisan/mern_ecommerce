import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, CheckCircle2, Copy, LockKeyhole, MapPin, MessageCircle, Package, Phone, Truck, Wallet } from 'lucide-react';
import { fetchProducts } from '@/api/catalog';
import { fetchOrderSuccess } from '@/api/checkout';
import LanguageSwitcher from '@/components/checkout/LanguageSwitcher';
import ProductGrid from '@/components/product/ProductGrid';
import EmptyState from '@/components/ui/EmptyState';
import SectionHeader from '@/components/ui/SectionHeader';
import useLanguage from '@/hooks/useLanguage';
import useMoney from '@/hooks/useMoney';
import useSeo from '@/hooks/useSeo';
import useSettings from '@/hooks/useSettings';
import { paymentLabel } from '@/lib/checkout';
import { telHref, whatsappHref } from '@/lib/contact';
import { readOrderToken } from '@/lib/orderToken';
import { cn } from '@/lib/utils';

const STEP_KEYS = ['os_step1', 'os_step2', 'os_step3', 'os_step4'];

// Where the order is in the four steps. Anything beyond "pending" means we have already confirmed it.
const stepIndex = (status) => {
  if (['delivered', 'completed'].includes(status)) return 3;
  if (['shipped', 'in_transit', 'out_for_delivery', 'handed_to_courier'].includes(status)) return 2;
  if (status === 'pending') return 1;
  return 1;
};

function Skeleton({ label }) {
  return (
    <div className="sf-container max-w-3xl py-10" aria-busy="true" aria-label={label}>
      <div className="mx-auto mb-6 size-24 animate-pulse rounded-full bg-sunken" />
      <div className="h-72 animate-pulse rounded-card bg-sunken" />
    </div>
  );
}

function CopyButton({ text }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      /* clipboard blocked: the number is still on screen */
    }
  };

  return (
    <button type="button" onClick={copy} className="os-copy" aria-label={t('os_copy_aria')}>
      {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      {copied ? t('os_copied') : t('os_copy')}
    </button>
  );
}

function Chip({ tone = 'neutral', icon: Icon, children }) {
  return (
    <span className={cn('os-chip', `os-chip--${tone}`)}>
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      {children}
    </span>
  );
}

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
};

/**
 * /order/success/:id. Private: shown only to whoever has the token returned when the order was placed.
 * Gradient order card, status chips, photo item list, delivery steps, call / WhatsApp help and more to shop.
 */
export default function OrderSuccessPage() {
  const { id } = useParams();
  const { lang, t } = useLanguage();
  const money = useMoney();
  const { settings } = useSettings();
  useSeo({ title: t('os_title'), noindex: true });

  const { data: order, isLoading, isError } = useQuery({
    queryKey: ['order', 'success', id],
    queryFn: () => fetchOrderSuccess(id, readOrderToken(id)),
    retry: false,
    staleTime: 5 * 60_000,
  });

  // "More from <category you bought from>", or featured products when we do not know one.
  const focus = order?.categories?.[0];
  const { data: more } = useQuery({
    queryKey: ['order', 'more', focus?.slug ?? 'featured'],
    queryFn: () => fetchProducts({ ...(focus ? { category: focus.slug } : { sort: 'featured' }), limit: 8 }),
    enabled: Boolean(order),
    staleTime: 5 * 60_000,
  });

  if (isLoading) return <Skeleton label={t('os_loading')} />;

  if (isError || !order) {
    return (
      <div className="sf-container py-12" lang={lang}>
        <EmptyState icon={LockKeyhole} title={t('os_error_title')} text={t('os_error_text')}>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/track-order" className="sf-btn sf-btn--primary">
              {t('os_track')}
            </Link>
            <Link to="/shop" className="sf-btn sf-btn--ghost">
              {t('continue_shopping')}
            </Link>
          </div>
        </EmptyState>
      </div>
    );
  }

  const { customer } = order;
  const firstName = customer.name?.trim().split(/\s+/)[0];
  const address = [customer.address, customer.city, customer.postalCode].filter(Boolean).join(', ');
  const current = stepIndex(order.status);

  const orderedSlugs = new Set(order.items.map((item) => item.slug).filter(Boolean));
  const suggestions = (more?.items ?? []).filter((product) => !orderedSlugs.has(product.slug)).slice(0, 5);

  const { store, social } = settings;
  const call = telHref(store.phone);
  const whatsapp = whatsappHref(social.whatsapp);
  const whatsappText = encodeURIComponent(t('os_whatsapp_text', { orderNumber: order.orderNumber }));
  const whatsappLink = whatsapp ? `${whatsapp}${whatsapp.includes('?') ? '&' : '?'}text=${whatsappText}` : null;

  const paid = order.paymentStatus === 'paid';

  return (
    <div className="sf-container max-w-3xl py-10 sm:py-14" lang={lang}>
      <div className="mb-4 flex justify-end">
        <LanguageSwitcher />
      </div>

      <header className="mb-8 text-center">
        <span className="os-badge">
          <span className="os-badge__dot os-badge__dot--a" aria-hidden="true" />
          <span className="os-badge__dot os-badge__dot--b" aria-hidden="true" />
          <CheckCircle2 className="size-12" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">{firstName ? t('os_thanks_name', { name: firstName }) : t('os_thanks')}</h1>
        <p className="mx-auto mt-3 max-w-md text-ink-soft">{t('os_intro')}</p>
      </header>

      <article className="sf-panel overflow-hidden">
        <div className="os-head">
          <div>
            <p className="os-head__label">{t('os_order_number')}</p>
            <p className="os-head__value">{order.orderNumber}</p>
          </div>
          <div className="flex items-center gap-4 sm:flex-col sm:items-end sm:gap-1.5">
            <div className="sm:text-right">
              <p className="os-head__label">{t('os_date')}</p>
              <p className="text-sm font-semibold">{formatDate(order.createdAt)}</p>
            </div>
            <CopyButton text={order.orderNumber} />
          </div>
        </div>

        <div className="space-y-8 p-5 sm:p-8">
          <div className="flex flex-wrap gap-2">
            <Chip tone="warn" icon={Package}>
              {order.statusLabel || order.status}
            </Chip>
            <Chip tone={paid ? 'ok' : 'warn'} icon={Wallet}>
              {paid ? t('os_paid') : t('os_pay_on_delivery')}
            </Chip>
            <Chip>{paymentLabel(order.paymentMethod, t)}</Chip>
          </div>

          <section aria-labelledby="os-items">
            <h2 id="os-items" className="co-label">
              {t('os_items', { count: order.itemCount ?? order.items.length })}
            </h2>
            <ul className="space-y-2.5">
              {order.items.map((item, index) => {
                const image = item.image ? <img src={item.image} alt="" className="size-full object-cover" loading="lazy" /> : null;
                return (
                  <li key={`${item.productName}-${index}`} className="os-item">
                    {item.slug ? (
                      <Link to={`/shop/${item.slug}`} className="os-item__img" tabIndex={-1} aria-hidden="true">
                        {image}
                      </Link>
                    ) : (
                      <span className="os-item__img">{image}</span>
                    )}
                    <span className="min-w-0 flex-1">
                      {item.slug ? (
                        <Link to={`/shop/${item.slug}`} className="block truncate text-sm font-bold hover:text-accent-ink">
                          {item.productName}
                        </Link>
                      ) : (
                        <span className="block truncate text-sm font-bold">{item.productName}</span>
                      )}
                      {item.variantName && <span className="block truncate text-xs text-ink-faint">{item.variantName}</span>}
                      <span className="text-xs text-ink-soft">
                        {item.quantity} × {money(item.unitPrice)}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-bold tabular-nums">{money(item.subtotal)}</span>
                  </li>
                );
              })}
            </ul>

            <dl className="os-totals">
              <div>
                <dt>{t('subtotal')}</dt>
                <dd>{money(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="text-success">
                  <dt>
                    {t('discount')}
                    {order.couponCode ? ` (${order.couponCode})` : ''}
                  </dt>
                  <dd>−{money(order.discount)}</dd>
                </div>
              )}
              <div>
                <dt>
                  {t('shipping')}
                  {order.zone ? ` · ${order.zone}` : ''}
                </dt>
                <dd>{order.shippingCost === 0 ? <span className="text-success">{t('free')}</span> : money(order.shippingCost)}</dd>
              </div>
              <div className="os-totals__grand">
                <dt>{t('total')}</dt>
                <dd>{money(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="os-info">
              <h2 className="co-label flex items-center gap-1.5">
                <MapPin className="size-3.5" aria-hidden="true" /> {t('os_delivery_to')}
              </h2>
              <p className="font-bold">{customer.name}</p>
              {customer.phone && <p className="text-sm text-ink-soft">{customer.phone}</p>}
              {address && <p className="text-sm text-ink-soft">{address}</p>}
            </div>
            <div className="os-info">
              <h2 className="co-label flex items-center gap-1.5">
                <Wallet className="size-3.5" aria-hidden="true" /> {t('os_payment')}
              </h2>
              <p className="font-bold">{paymentLabel(order.paymentMethod, t)}</p>
              <p className="text-sm text-ink-soft">{paid ? t('os_paid_full') : t('os_pay_when_arrives', { amount: money(order.total) })}</p>
              {order.notes && <p className="mt-2 text-sm text-ink-soft">{t('os_note', { note: order.notes })}</p>}
            </div>
          </section>

          <section aria-labelledby="os-next">
            <h2 id="os-next" className="co-label flex items-center gap-1.5">
              <Truck className="size-3.5" aria-hidden="true" /> {t('os_next')}
            </h2>
            <ol className="os-steps">
              {STEP_KEYS.map((key, index) => (
                <li key={key} className={cn('os-step', index < current && 'is-done', index === current && 'is-current')} aria-current={index === current ? 'step' : undefined}>
                  <span className="os-step__dot">{index < current ? <Check className="size-4" aria-hidden="true" /> : index + 1}</span>
                  <span>
                    <b className="block text-sm">{t(`${key}_title`)}</b>
                    <small className="block text-xs leading-snug text-ink-faint">{t(`${key}_text`)}</small>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {(call || whatsappLink) && (
            <section className="os-help">
              <div>
                <p className="font-bold">{t('os_help_title')}</p>
                <p className="text-sm text-ink-soft">{t('os_help_text', { orderNumber: order.orderNumber })}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {call && (
                  <a href={call} className="sf-btn sf-btn--ghost">
                    <Phone className="size-4" aria-hidden="true" />
                    {store.phone}
                  </a>
                )}
                {whatsappLink && (
                  <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="sf-btn os-wa">
                    <MessageCircle className="size-4" aria-hidden="true" />
                    WhatsApp
                  </a>
                )}
              </div>
            </section>
          )}

          <div className="flex flex-wrap justify-center gap-3">
            <Link to={`/track-order?query=${encodeURIComponent(order.orderNumber)}`} className="sf-btn sf-btn--ghost">
              {t('os_track')}
            </Link>
            <Link to="/shop" className="sf-btn sf-btn--primary">
              {t('continue_shopping')}
            </Link>
          </div>
        </div>
      </article>

      {suggestions.length > 0 && (
        <section className="mt-12" aria-label={t('os_more_aria')}>
          <SectionHeader
            eyebrow={t('os_while_you_wait')}
            title={focus ? t('os_more_from', { name: focus.name }) : t('os_you_may_like')}
            href={focus ? `/category/${focus.slug}` : '/shop'}
          />
          <ProductGrid products={suggestions} />
        </section>
      )}
    </div>
  );
}