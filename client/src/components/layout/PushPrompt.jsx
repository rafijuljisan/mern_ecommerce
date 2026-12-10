import { BellOff, BellRing } from 'lucide-react';
import Button from '@/components/ui/Button';

const linkButton =
  'text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';

/** The "desktop alerts" strip inside the bell dropdown. `push` is the result of usePushNotifications(). */
export default function PushPrompt({ push }) {
  const { status, busy, enable, disable, sendTest } = push;

  if (status === 'unavailable') return null;

  if (status === 'blocked') {
    return (
      <div className="flex items-start gap-2 border-b border-amber-100 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
        <BellOff className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>Desktop alerts are blocked. Allow notifications for this site in your browser settings to turn them on.</span>
      </div>
    );
  }

  if (status === 'connecting') {
    return <p className="border-b border-slate-100 px-4 py-2.5 text-xs text-slate-500">Setting up desktop alerts…</p>;
  }

  if (status === 'on') {
    return (
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5">
        <span className="flex items-center gap-1.5 text-xs font-medium text-green-700">
          <BellRing className="size-3.5" aria-hidden="true" />
          Desktop alerts are on
        </span>
        <span className="flex items-center gap-3">
          <button type="button" onClick={sendTest} disabled={busy} className={`${linkButton} text-primary-600 hover:text-primary-800`}>
            Send test
          </button>
          <button type="button" onClick={disable} disabled={busy} className={`${linkButton} text-slate-500 hover:text-slate-800`}>
            Turn off
          </button>
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-3 border-b border-primary-100 bg-primary-50 px-4 py-2.5">
      <span className="flex items-center gap-1.5 text-xs font-medium text-primary-800">
        <BellRing className="size-3.5 shrink-0" aria-hidden="true" />
        Get desktop alerts for new orders and notes.
      </span>
      <Button size="sm" onClick={enable} loading={busy}>
        Turn on
      </Button>
    </div>
  );
}