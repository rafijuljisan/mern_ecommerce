import { Check } from 'lucide-react';
import Reveal from '@/components/ui/Reveal';
import useSettings from '@/hooks/useSettings';
import { assetUrl } from '@/lib/assets';
import { cn } from '@/lib/utils';

/** "About the brand" block. Only shown when a title, text or points are set in the admin. */
export default function StorySection() {
  const { settings } = useSettings();
  const { title, text, points, image } = settings.story;
  const picture = assetUrl(image, 'lg');

  if (!title && !text && points.length === 0) return null;

  return (
    <section id="story" className="sf-container sf-section scroll-mt-28">
      <Reveal>
        <div className={cn('sf-story sf-panel', !picture && 'is-solo')}>
          {picture && (
            <div className="sf-story__media">
              <img src={picture} alt={title || ''} loading="lazy" decoding="async" />
            </div>
          )}
          <div className="space-y-4">
            {title && <h2 className="text-2xl sm:text-3xl">{title}</h2>}
            {text && <p className="whitespace-pre-line leading-relaxed text-ink-soft">{text}</p>}
            {points.length > 0 && (
              <ul className="space-y-2.5">
                {points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 font-medium">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
                      <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}