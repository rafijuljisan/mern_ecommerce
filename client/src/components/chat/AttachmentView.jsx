import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Loader2 } from 'lucide-react';
import { fetchAttachment } from '@/api/chat';
import { formatBytes } from '@/lib/chat';
import { cn } from '@/lib/utils';

/** One attachment: images are shown inline, everything else is a download button. */
export default function AttachmentView({ attachment, mine }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [url, setUrl] = useState(null);

  const { data: blob } = useQuery({
    queryKey: ['chat-attachment', attachment.id],
    queryFn: () => fetchAttachment(attachment.id),
    enabled: attachment.is_image,
    staleTime: Infinity,
    gcTime: 10 * 60 * 1000,
    retry: 1,
  });

  useEffect(() => {
    if (!blob) return undefined;

    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  const download = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const file = await fetchAttachment(attachment.id);
      const href = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = href;
      link.download = attachment.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 10_000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  if (attachment.is_image) {
    if (!url) return <div className="flex h-24 w-40 items-center justify-center rounded-lg bg-black/5 text-xs opacity-60">Loading image…</div>;

    return (
      <button type="button" onClick={() => window.open(url, '_blank', 'noopener')} className="block overflow-hidden rounded-lg">
        <img src={url} alt={attachment.name} className="max-h-60 max-w-full rounded-lg object-cover" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={busy}
      className={cn(
        'flex w-full max-w-xs items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition',
        mine ? 'bg-white/15 hover:bg-white/25' : 'bg-slate-100 hover:bg-slate-200'
      )}
    >
      <FileText className="size-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{attachment.name}</span>
        <span className="opacity-70">{failed ? 'Download failed, tap to retry' : formatBytes(attachment.size)}</span>
      </span>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
    </button>
  );
}