import { Fragment, useMemo } from 'react';
import { cn } from '@/lib/utils';

/** Seamless looping announcement ticker. Speed stays constant however long the text is; hover pauses it. */
export default function Marquee({ messages, className }) {
  const { repeat, duration } = useMemo(() => {
    const chars = Math.max(1, messages.reduce((total, message) => total + message.length + 4, 0));
    const times = Math.min(12, Math.max(1, Math.ceil(300 / chars))); // one group is always wider than the screen
    return { repeat: times, duration: Math.max(20, Math.round(chars * times * 0.18)) };
  }, [messages]);

  const group = (hidden) => (
    <div className="sf-marquee__group" aria-hidden={hidden || undefined}>
      {Array.from({ length: repeat }, (_, round) =>
        messages.map((message, index) => (
          <Fragment key={`${round}-${index}`}>
            <span className="sf-marquee__item">{message}</span>
            <span className="sf-marquee__sep" aria-hidden="true">
              ✦
            </span>
          </Fragment>
        ))
      )}
    </div>
  );

  return (
    <div className={cn('sf-marquee', className)} role="marquee" aria-label="Announcement">
      <div className="sf-marquee__track" style={{ '--sf-marquee-duration': `${duration}s` }}>
        {group(false)}
        {group(true)}
      </div>
    </div>
  );
}