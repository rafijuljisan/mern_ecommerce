import { Link } from 'react-router-dom';
import { ArrowUpRight, Facebook, Instagram, Mail, MapPin, MessageCircle, Music2, Phone, Twitter, Youtube } from 'lucide-react';
import Logo from '@/components/layout/Logo';
import { HELP_LINKS } from '@/config/navigation';
import useCategories from '@/hooks/useCategories';
import useSettings from '@/hooks/useSettings';

const SOCIALS = [
  ['facebook', 'Facebook', Facebook],
  ['instagram', 'Instagram', Instagram],
  ['twitter', 'X', Twitter],
  ['youtube', 'YouTube', Youtube],
  ['tiktok', 'TikTok', Music2],
];

function Column({ title, children }) {
  return (
    <div>
      <h3 className="sf-footer__heading">{title}</h3>
      <ul className="space-y-2.5 text-sm">{children}</ul>
    </div>
  );
}

const ExternalLink = ({ href, children, ...props }) => (
  <a href={href} className="sf-link inline-flex items-center gap-2 break-all" {...props}>
    {children}
  </a>
);

export default function Footer() {
  const { settings } = useSettings();
  const { tree } = useCategories();
  const { store, chrome, social } = settings;

  const socials = SOCIALS.filter(([key]) => social[key]);
  const whatsappNumber = social.whatsapp.replace(/\D/g, '');

  return (
    <footer className="sf-footer sf-chrome">
      <div className="sf-container pt-12 sm:pt-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
          <div className="space-y-5">
            <Logo where="footer" />
            {store.slogan && <p className="sf-soft max-w-xs text-sm leading-relaxed">{store.slogan}</p>}

            {chrome.paymentMethods.length > 0 && (
              <div className="flex flex-wrap gap-1.5" aria-label="Payment methods">
                {chrome.paymentMethods.map((method) => (
                  <span key={method} className="sf-chip">
                    {method}
                  </span>
                ))}
              </div>
            )}

            {socials.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {socials.map(([key, label, Icon]) => (
                  <a key={key} href={social[key]} target="_blank" rel="noopener noreferrer" className="sf-social" aria-label={label}>
                    <Icon className="size-4" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <Column title="Shop">
            <li>
              <Link to="/shop" className="sf-link">
                All products
              </Link>
            </li>
            <li>
              <Link to="/flash-sale" className="sf-link">
                Flash sale
              </Link>
            </li>
            {tree.slice(0, 4).map((category) => (
              <li key={category.id}>
                <Link to={`/category/${category.slug}`} className="sf-link">
                  {category.name}
                </Link>
              </li>
            ))}
          </Column>

          <Column title="Help">
            {HELP_LINKS.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="sf-link">
                  {link.label}
                </Link>
              </li>
            ))}
          </Column>

          <Column title="Contact">
            {store.phone && (
              <li>
                <ExternalLink href={`tel:${store.phone}`}>
                  <Phone className="size-4 shrink-0" aria-hidden="true" />
                  {store.phone}
                </ExternalLink>
              </li>
            )}
            {whatsappNumber && (
              <li>
                <ExternalLink href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
                  WhatsApp {social.whatsapp}
                </ExternalLink>
              </li>
            )}
            {store.email && (
              <li>
                <ExternalLink href={`mailto:${store.email}`}>
                  <Mail className="size-4 shrink-0" aria-hidden="true" />
                  {store.email}
                </ExternalLink>
              </li>
            )}
            {store.address && (
              <li className="sf-soft flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{store.address}</span>
              </li>
            )}
          </Column>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-[color:var(--sh-line)] py-5 text-xs sf-soft sm:flex-row sm:items-center sm:justify-between">
          <span>
            &copy; {new Date().getFullYear()} {store.name}. All rights reserved.
          </span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {chrome.tradeLicense && <span>Trade licence: {chrome.tradeLicense}</span>}
            <a
              href="https://jisan.openwindowbd.com"
              target="_blank"
              rel="noopener noreferrer"
              className="sf-link inline-flex items-center gap-0.5 font-semibold"
            >
              Developed by Jisan Sheikh
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </a>
          </span>
        </div>
      </div>

      <p className="sf-wordmark" aria-hidden="true">
        {store.name}
      </p>
    </footer>
  );
}