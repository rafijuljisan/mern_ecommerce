import useSettings from '@/hooks/useSettings';

/** Narrow reading column for text policies: title, intro, the text itself and the "last updated" date. */
export default function PolicyLayout({ title, intro, children }) {
  const { settings } = useSettings();
  const updated = settings.policy.lastUpdated;

  return (
    <article className="mx-auto max-w-3xl pb-10">
      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {intro && <p className="mt-3 text-ink-soft">{intro}</p>}
      </header>

      <div className="sf-prose">{children}</div>

      {updated && (
        <p className="mt-10 border-t border-[color:var(--sh-line)] pt-4 text-sm text-ink-faint">Last updated: {updated}</p>
      )}
    </article>
  );
}