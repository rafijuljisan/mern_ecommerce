import { Banknote, Headset, ShieldCheck } from 'lucide-react';
import Reveal from '@/components/ui/Reveal';
import useMoney from '@/hooks/useMoney';
import useSettings from '@/hooks/useSettings';

/** Reassurances, shown only when the store settings back them up. */
export default function TrustStrip() {
  const { settings } = useSettings();
  const money = useMoney();
  const { chrome, shipping, store, social } = settings;

  const items = [
    chrome.paymentMethods.some((method) => /^(cod|cash)/i.test(method)) && {
      icon: Banknote,
      title: 'Cash on delivery',
      sub: 'Pay when you receive',
    },
    shipping.freeAbove > 0 && {
      icon: ShieldCheck,
      title: 'Free delivery',
      sub: `On orders over ${money(shipping.freeAbove)}`,
    },
    (store.phone || social.whatsapp) && {
      icon: Headset,
      title: 'Easy support',
      sub: 'Call or WhatsApp us',
    },
  ].filter(Boolean);

  if (items.length === 0) return null;

  return (
    <Reveal className="sf-container mt-5 sm:mt-6">
      <div className="sf-panel grid divide-line sm:grid-flow-col sm:auto-cols-fr sm:divide-x">
        {items.map(({ icon: Icon, title, sub }) => (
          <div key={title} className="flex items-center gap-3.5 px-5 py-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-100 text-accent-ink">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <p className="min-w-0 leading-snug">
              <b className="block text-sm">{title}</b>
              <span className="text-[13px] text-ink-soft">{sub}</span>
            </p>
          </div>
        ))}
      </div>
    </Reveal>
  );
}