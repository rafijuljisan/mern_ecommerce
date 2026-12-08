import Button from '@/components/ui/Button';

/** Floating bar shown while there are unsaved changes. */
export default function SaveBar({ count, saving, onDiscard, onSave }) {
  return (
    <div className="pointer-events-none sticky bottom-4 z-20 flex justify-center">
      <div className="pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
        <span className="size-2 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />

        <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">
          {count} unsaved {count === 1 ? 'change' : 'changes'}
          <span className="ml-2 hidden text-xs font-normal text-slate-400 md:inline">Ctrl/⌘ + S to save</span>
        </p>

        <Button variant="ghost" size="sm" onClick={onDiscard} disabled={saving}>
          Discard
        </Button>
        <Button size="sm" onClick={onSave} loading={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </div>
  );
}