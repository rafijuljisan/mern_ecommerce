import { Facebook, Instagram, Mail, MapPin, MessageCircle, Music2, Phone, Twitter, Youtube } from 'lucide-react';
import useSettings from '@/hooks/useSettings';
import { mapEmbedSrc, phoneHref, whatsappHref } from '@/lib/policy';

const SOCIALS = [
  ['facebook', 'Facebook', Facebook],
  ['instagram', 'Instagram', Instagram],
  ['twitter', 'X', Twitter],
  ['youtube', 'YouTube', Youtube],
  ['tiktok', 'TikTok', Music2],
];

function InfoRow({ icon: Icon, title, children }) {
  return (
    <div className="flex items-start gap-4">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-control bg-accent-100 text-accent-ink">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h3 className="text-lg">{title}</h3>
        {children}
      </div>
    </div>
  );
}

export default function ContactUsPolicy() {
  const { settings } = useSettings();
  const { store, social, chrome, policy } = settings;

  const socials = SOCIALS.filter(([key]) => social[key]);
  const whatsapp = social.whatsapp;
  const mapSrc = mapEmbedSrc(store.mapEmbed);

  return (
    <div className="space-y-12 pb-12">
      <header className="mx-auto max-w-3xl text-center">
        <h1 className="text-3xl sm:text-5xl">Let&apos;s start a conversation</h1>
        <p className="mt-4 text-ink-soft">
          Have a question about your order or our products? The <strong>{store.name}</strong> team is here to help.
        </p>
      </header>

      <div className="sf-panel mx-auto max-w-3xl space-y-8 p-6 sm:p-10">
        <h2 className="text-2xl">Contact information</h2>

        {store.address && (
          <InfoRow icon={MapPin} title="Our address">
            <p className="mt-1 text-ink-soft">{store.address}</p>
          </InfoRow>
        )}

        {store.email && (
          <InfoRow icon={Mail} title="Email support">
            <p className="mt-1 text-ink-soft">We aim to reply within {policy.responseHours} hours.</p>
            <a href={`mailto:${store.email}`} className="sf-link break-all font-semibold">
              {store.email}
            </a>
          </InfoRow>
        )}

        {store.phone && (
          <InfoRow icon={Phone} title="Call us">
            {chrome.hotlineHours && <p className="mt-1 text-ink-soft">Available {chrome.hotlineHours}.</p>}
            <a href={phoneHref(store.phone)} className="sf-link font-semibold">
              {store.phone}
            </a>
          </InfoRow>
        )}

        {whatsapp && (
          <InfoRow icon={MessageCircle} title="WhatsApp">
            <a href={whatsappHref(whatsapp)} target="_blank" rel="noopener noreferrer" className="sf-link mt-1 inline-block font-semibold">
              {whatsapp}
            </a>
          </InfoRow>
        )}

        {socials.length > 0 && (
          <div className="border-t border-[color:var(--sh-line)] pt-6">
            <h3 className="mb-3 text-lg">Connect with us</h3>
            <div className="flex flex-wrap gap-2">
              {socials.map(([key, label, Icon]) => (
                <a key={key} href={social[key]} target="_blank" rel="noopener noreferrer" className="sf-social" aria-label={label}>
                  <Icon className="size-4" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        )}

        {!store.email && !store.phone && !store.address && !whatsapp && (
          <p className="text-ink-soft">Our contact details will appear here soon.</p>
        )}
      </div>

      {mapSrc && (
        <section className="mx-auto max-w-5xl">
          <h2 className="mb-4 text-center text-2xl">Find us here</h2>
          <div className="aspect-[16/9] max-h-[420px] w-full overflow-hidden rounded-card border border-[color:var(--sh-line)]">
            <iframe
              src={mapSrc}
              title={`${store.name} on the map`}
              className="size-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </section>
      )}
    </div>
  );
}