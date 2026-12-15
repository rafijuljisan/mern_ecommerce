import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { placeOrder } from '@/api/checkout';
import useCart from '@/hooks/useCart';
import useCartQuote, { CART_QUOTE_KEY } from '@/hooks/useCartQuote';
import useCheckoutConfig from '@/hooks/useCheckoutConfig';
import useLanguage from '@/hooks/useLanguage';
import useLeadCapture from '@/hooks/useLeadCapture';
import { FIELD_ORDER, buildOrderPayload, emptyForm, readError, shippingWeight, validateForm } from '@/lib/checkout';
import { saveOrderToken } from '@/lib/orderToken';
import { trackEvent } from '@/lib/pixels';

/**
 * All checkout behaviour in one place, shared by the /checkout page and the quick-checkout drawer
 * so both always follow the same admin field rules, pricing, validation and anti-fraud handling.
 *
 *   source:   "checkout" | "quick_checkout" (also the id prefix of the inputs and the lead source)
 *   active:   false pauses all network work (the drawer is closed)
 *   onPlaced: runs right after a successful order, before the redirect (the drawer closes itself)
 */
export default function useCheckoutController({ source, active = true, trackCheckout = true, onPlaced }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { lines, clear } = useCart();
  const { t } = useLanguage();
  const configQuery = useCheckoutConfig(active);
  const config = configQuery.data ?? null;
  const prefix = source === 'quick_checkout' ? 'qc' : 'co';

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [conflict, setConflict] = useState(null); // { maskedEmail } while the customer must choose an account
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [done, setDone] = useState(false); // the order exists; we are only waiting for the redirect

  const busy = useRef(false); // re-entry guard: a double tap must never create two orders
  const placed = useRef(false);

  // Once the admin rules arrive: pick the first delivery zone and a payment method that exists.
  useEffect(() => {
    if (!config) return;
    setForm((current) => {
      const zoneId = current.zoneId || config.defaultZoneId || '';
      const methods = config.paymentMethods ?? [];
      const paymentMethod = methods.includes(current.paymentMethod) ? current.paymentMethod : methods.includes('cod') ? 'cod' : (methods[0] ?? '');
      return zoneId === current.zoneId && paymentMethod === current.paymentMethod ? current : { ...current, zoneId, paymentMethod };
    });
  }, [config]);

  const quote = useCartQuote({
    lines,
    zoneId: config?.fields.zone.visible ? form.zoneId : null,
    weightKg: shippingWeight(form, config),
    couponCode: appliedCoupon,
    enabled: active,
  });

  useLeadCapture({ enabled: active && Boolean(config), source, form, lines, doneRef: placed });

  // InitiateCheckout each time the checkout form is shown with items in the cart.
  const hasLines = lines.length > 0;
  useEffect(() => {
    if (!trackCheckout || !active || !hasLines) return;
    trackEvent('InitiateCheckout', {
      contentIds: lines.map((line) => line.contentId ?? line.productId),
      value: lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
      quantity: lines.reduce((sum, line) => sum + line.quantity, 0),
      dedupeKey: `checkout:${source}`,
    });
    // Fires when the form becomes visible, not on every cart edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackCheckout, active, hasLines]);

  const setField = useCallback((name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
    setMessage('');
  }, []);

  const applyCoupon = useCallback(() => setAppliedCoupon(form.couponCode.trim().toUpperCase()), [form.couponCode]);
  const removeCoupon = useCallback(() => {
    setAppliedCoupon('');
    setForm((current) => ({ ...current, couponCode: '' }));
  }, []);

  const focusFirst = (found) => {
    const first = FIELD_ORDER.find((name) => found[name]);
    if (first) document.getElementById(`${prefix}-${first}`)?.focus();
  };

  const submit = useCallback(
    async (customerChoice = null) => {
      if (busy.current || !config) return;

      setMessage('');
      if (!lines.length) {
        setMessage(t('msg_cart_empty'));
        return;
      }

      const found = validateForm(form, config, t);
      if (Object.keys(found).length) {
        setErrors(found);
        focusFirst(found);
        return;
      }

      if (quote.data?.coupon && !quote.data.coupon.valid) {
        setMessage(t('msg_fix_coupon'));
        return;
      }

      busy.current = true;
      setSubmitting(true);
      setErrors({});

      try {
        const result = await placeOrder(
          buildOrderPayload({
            form,
            config,
            lines,
            appliedCoupon,
            expectedTotal: quote.isCurrent ? quote.data.summary.total : undefined,
            customerChoice,
          })
        );

        placed.current = true;
        setDone(true);
        if (result.order) saveOrderToken(result.order.id, result.accessToken);
        clear();
        queryClient.removeQueries({ queryKey: CART_QUOTE_KEY });
        onPlaced?.();
        // A null order is the honeypot's silent success: nothing was saved, the bot just goes home.
        navigate(result.order ? `/order/success/${result.order.id}` : '/', { replace: true });
      } catch (error) {
        const info = readError(error);

        if (info.code === 'CUSTOMER_CONFLICT') {
          setConflict({ maskedEmail: info.maskedEmail });
        } else if (info.code === 'CART_CHANGED' || info.code === 'PRICE_CHANGED') {
          setMessage(info.code === 'PRICE_CHANGED' ? t('msg_price_changed') : info.message);
          queryClient.invalidateQueries({ queryKey: CART_QUOTE_KEY });
        } else if (info.status === 422 && Object.keys(info.fields).length) {
          const mapped = {};
          let general = '';
          for (const [field, text] of Object.entries(info.fields)) {
            if (FIELD_ORDER.includes(field) || field === 'couponCode') mapped[field] = text;
            else general = general || text;
          }
          setErrors(mapped);
          if (general || !Object.keys(mapped).length) setMessage(general || info.message);
          focusFirst(mapped);
        } else {
          setMessage(info.hasServerMessage ? info.message : t(info.status ? 'error_generic' : 'error_network'));
        }
      } finally {
        busy.current = false;
        setSubmitting(false);
      }
    },
    // focusFirst only reads `prefix`, which never changes for a mounted controller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config, form, lines, quote.data, quote.isCurrent, appliedCoupon, clear, navigate, queryClient, onPlaced, t]
  );

  const resolveConflict = useCallback(
    (choice) => {
      setConflict(null);
      submit(choice);
    },
    [submit]
  );

  const cancelConflict = useCallback(() => setConflict(null), []);

  return {
    prefix,
    lines,
    config,
    configQuery,
    form,
    setField,
    errors,
    message,
    submitting,
    done,
    submit,
    quote,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    conflict,
    resolveConflict,
    cancelConflict,
  };
}
