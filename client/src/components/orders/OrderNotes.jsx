import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { StickyNote } from 'lucide-react';
import { addOrderNote, orderKey } from '@/api/orders';
import Button from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { initialsOf } from '@/lib/user';

export default function OrderNotes({ order }) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [body, setBody] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: (text) => addOrderNote(order.id, text),
    onSuccess: (note) => {
      // Newest first, like the server.
      queryClient.setQueryData(orderKey(order.id), (current) => (current ? { ...current, notes: [note, ...current.notes] } : current));
      setBody('');
      setError('');
    },
    onError: (failure) => {
      const parsed = parseApiError(failure, 'Could not add the note.');
      setError(parsed.fieldErrors.body ?? parsed.message);
      toast.error(parsed.fieldErrors.body ?? parsed.message);
    },
  });

  const submit = (event) => {
    event.preventDefault();
    const text = body.trim();
    if (!text) {
      setError('Write something first.');
      return;
    }
    setError('');
    mutation.mutate(text);
  };

  return (
    <Card className="pb-2">
      <CardHeader title="Internal notes" subtitle="Only staff can see these" />

      {can('orders.notes') && (
        <form onSubmit={submit} className="mt-4 px-5" noValidate>
          <textarea
            rows={3}
            maxLength={5000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Add a note for your team…"
            aria-label="New note"
            aria-invalid={Boolean(error)}
            className="block w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
          />
          {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
          <div className="mt-2 flex justify-end">
            <Button type="submit" size="sm" loading={mutation.isPending}>
              Add note
            </Button>
          </div>
        </form>
      )}

      {order.notes.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-5 py-8 text-center text-slate-400">
          <StickyNote className="size-6" aria-hidden="true" />
          <p className="text-sm">No notes yet.</p>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100 px-5">
          {order.notes.map((note) => (
            <li key={note.id} className="flex gap-3 py-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
                {initialsOf(note.user?.name ?? '?')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">{note.user?.name ?? 'System'}</span> · {formatDateTime(note.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">{note.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}