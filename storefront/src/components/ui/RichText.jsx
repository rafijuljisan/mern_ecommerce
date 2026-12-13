import { useMemo } from 'react';
import DOMPurify from 'dompurify';
import { cn } from '@/lib/utils';

const EMBED = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com|player\.vimeo\.com)\//;

let hooked = false;
function ensureHooks() {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'IFRAME' && !EMBED.test(node.getAttribute('src') ?? '')) node.remove();
    if (node.tagName === 'A' && node.getAttribute('target') === '_blank') node.setAttribute('rel', 'noopener noreferrer');
  });
}

/** Renders admin-written HTML (the rich text editor output) after sanitising it. Only YouTube / Vimeo embeds survive. */
export default function RichText({ html, className }) {
  const clean = useMemo(() => {
    ensureHooks();
    return DOMPurify.sanitize(html ?? '', {
      ADD_TAGS: ['iframe'],
      ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'target'],
      FORBID_TAGS: ['style', 'form', 'input', 'button'],
    });
  }, [html]);

  return <div className={cn('sf-prose', className)} dangerouslySetInnerHTML={{ __html: clean }} />;
}