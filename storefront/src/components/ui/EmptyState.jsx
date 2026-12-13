import { PackageSearch } from 'lucide-react';

export default function EmptyState({ title, text, icon: Icon = PackageSearch, children }) {
  return (
    <div className="sf-panel flex flex-col items-center gap-4 px-6 py-14 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-accent-100 text-accent-ink">
        <Icon className="size-7" aria-hidden="true" />
      </span>
      <div className="max-w-sm space-y-1.5">
        <h2 className="text-xl">{title}</h2>
        {text && <p className="text-ink-soft">{text}</p>}
      </div>
      {children}
    </div>
  );
}