import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import useSettings from '@/hooks/useSettings';

const MANAGED = 'data-sf-seo';

function setMeta(attribute, key, content) {
  const selector = `meta[${attribute}="${key}"][${MANAGED}]`;
  let element = document.head.querySelector(selector);

  if (!content) {
    element?.remove();
    return;
  }
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    element.setAttribute(MANAGED, '');
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function setLink(rel, href) {
  let element = document.head.querySelector(`link[rel="${rel}"][${MANAGED}]`);
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    element.setAttribute(MANAGED, '');
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

/**
 * Page title, description, canonical URL, Open Graph / Twitter tags and optional JSON-LD structured data.
 * Search engines that run JavaScript (Google) read these. Link previews on Facebook / WhatsApp need the
 * same tags in the server's HTML, which the SEO step adds.
 */
export default function useSeo({ title, description, image, type = 'website', noindex = false, jsonLd } = {}) {
  const { settings } = useSettings();
  const { pathname } = useLocation();
  const siteName = settings.store.name;
  const fallbackDescription = settings.seo.defaultDescription;
  const fallbackImage = settings.seo.ogImage;
  const ld = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const fullTitle = title ? `${title} – ${siteName}` : siteName;
    const text = description || fallbackDescription;
    const url = `${window.location.origin}${pathname}`;

    document.title = fullTitle;
    setMeta('name', 'description', text);
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : '');
    setLink('canonical', url);

    setMeta('property', 'og:site_name', siteName);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', text);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', image || fallbackImage);
    setMeta('name', 'twitter:card', image || fallbackImage ? 'summary_large_image' : 'summary');

    let script = document.head.querySelector(`script[type="application/ld+json"][${MANAGED}]`);
    if (ld) {
      if (!script) {
        script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute(MANAGED, '');
        document.head.appendChild(script);
      }
      script.textContent = ld;
    } else {
      script?.remove();
    }
  }, [title, description, image, type, noindex, ld, pathname, siteName, fallbackDescription, fallbackImage]);

  // Leaving the page removes its tags, so the next page starts clean.
  useEffect(
    () => () => {
      document.head.querySelectorAll(`[${MANAGED}]`).forEach((element) => element.remove());
    },
    []
  );
}