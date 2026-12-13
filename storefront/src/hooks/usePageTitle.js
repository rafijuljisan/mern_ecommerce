import { useEffect } from 'react';
import useSettings from '@/hooks/useSettings';

/** Sets the browser tab title to "Page – Store name". Full SEO tags (description, Open Graph) come with the SEO step. */
export default function usePageTitle(title) {
  const { settings } = useSettings();
  const storeName = settings.store.name;

  useEffect(() => {
    if (title) document.title = `${title} – ${storeName}`;
  }, [title, storeName]);
}