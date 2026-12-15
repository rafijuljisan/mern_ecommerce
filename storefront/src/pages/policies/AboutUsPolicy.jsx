import { Link } from 'react-router-dom';
import { BadgeCheck, Clock, Eye, HeartHandshake, Mail, Phone } from 'lucide-react';
import useMoney from '@/hooks/useMoney';
import useSettings from '@/hooks/useSettings';
import { phoneHref, processingRange } from '@/lib/policy';

export default function AboutUsPolicy() {
  const { settings } = useSettings();
  const formatMoney = useMoney();
  const { store, story, policy, shipping } = settings;

  const processing = processingRange(policy);

  const pillars = [
    {
      icon: BadgeCheck,
      title: 'Uncompromising quality',
      text: 'We carefully check every product in our catalogue. If it is not good enough for us, it is not good enough for you.',
    },
    {
      icon: HeartHandshake,
      title: 'Customer first',
      text:
        policy.returnDays > 0
          ? `Not happy with something? Return it within ${policy.returnDays} days and we will make it right.`
          : 'You are at the centre of everything we do, with friendly support whenever you need it.',
    },
    {
      icon: Clock,
      title: 'Fast and reliable',
      text:
        shipping.freeAbove > 0
          ? `Orders are processed ${processing}, and delivery is free on orders above ${formatMoney(shipping.freeAbove)}.`
          : `Orders are processed ${processing} and packed securely.`,
    },
    {
      icon: Eye,
      title: 'Transparency',
      text: 'No hidden fees and no confusing policies. Delivery charges are shown before you place an order.',
    },
  ];

  return (
    <div className="space-y-16 pb-12 sm:space-y-20">
      <header className="mx-auto max-w-3xl text-center">
        <h1 className="text-3xl sm:text-5xl">About {store.name}</h1>
        {store.slogan && <p className="mt-4 text-lg font-semibold sm:text-xl">&ldquo;{store.slogan}&rdquo;</p>}
        <p className="mt-4 text-ink-soft">
          We are more than an online shop. We are a team dedicated to sourcing quality products and delivering a shopping experience you can
          trust, right to your doorstep.
        </p>
      </header>

      <section className="mx-auto max-w-3xl space-y-4">
        <h2 className="text-2xl sm:text-3xl">{story.title || 'Our story'}</h2>
        <p className="whitespace-pre-line leading-relaxed text-ink-soft">
          {story.text ||
            `${store.name} grew from a simple idea: a store that does not just sell products, but cares about the whole customer journey from the first click to the doorstep.`}
        </p>
        {story.points.length > 0 && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {story.points.map((point) => (
              <li key={point} className="flex items-start gap-2 text-sm">
                <BadgeCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mx-auto mb-8 max-w-2xl text-center">
          <h2 className="text-2xl sm:text-3xl">What we stand for</h2>
          <p className="mt-2 text-ink-soft">The values that guide everything we do, every day.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map(({ icon: Icon, title, text }) => (
            <div key={title} className="sf-panel p-5">
              <span className="mb-4 flex size-11 items-center justify-center rounded-control bg-accent-100 text-accent-ink">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mb-2 text-lg">{title}</h3>
              <p className="text-sm leading-relaxed text-ink-soft">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="sf-panel mx-auto max-w-3xl p-8 text-center sm:p-10">
        <h2 className="text-2xl sm:text-3xl">Questions? We are here to help.</h2>
        <p className="mt-2 text-ink-soft">Reach out any time and the {store.name} team will get back to you.</p>
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {store.email && (
            <a href={`mailto:${store.email}`} className="sf-btn">
              <Mail className="size-4" aria-hidden="true" />
              Email us
            </a>
          )}
          {store.phone && (
            <a href={phoneHref(store.phone)} className="sf-btn sf-btn--ghost">
              <Phone className="size-4" aria-hidden="true" />
              {store.phone}
            </a>
          )}
          <Link to="/policies/contact-us" className="sf-link text-sm font-semibold">
            All contact details
          </Link>
        </div>
      </section>
    </div>
  );
}