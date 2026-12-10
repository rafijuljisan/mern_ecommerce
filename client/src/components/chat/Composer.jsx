import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Send, X } from 'lucide-react';
import { CHAT_KEYS, editMessage, searchMentions, sendMessage } from '@/api/chat';
import Button from '@/components/ui/Button';
import { MAX_FILE_MB, MAX_FILES, formatBytes } from '@/lib/chat';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

// "@ali" / "#1042" typed at the start of the text or after whitespace, right before the caret.
const TRIGGER = /(?:^|\s)([@#])([^\s@#]{0,30})$/u;
const TYPING_GAP_MS = 2000;

function useDebounced(value, delay = 200) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

/**
 * Message box. Give it `key={editing?.id ?? 'new'}` so it restarts when the person starts or ends an edit.
 * `editing` = { id, text, mentions } edits a message instead of sending a new one.
 */
export default function Composer({ conversationId, canSend, editing, onEditDone, onSent, onTyping }) {
  const queryClient = useQueryClient();
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const lastTyping = useRef(0);

  const [text, setText] = useState(editing?.text ?? '');
  const [mentions, setMentions] = useState(editing?.mentions ?? []);
  const [files, setFiles] = useState([]);
  const [trigger, setTrigger] = useState(null);
  const [highlight, setHighlight] = useState(0);
  const [error, setError] = useState('');

  const mentionType = trigger?.prefix === '#' ? 'order' : 'user';
  const query = useDebounced(trigger?.query ?? '');
  const suggestions = useQuery({
    queryKey: ['chat-mention', mentionType, query],
    queryFn: () => searchMentions(mentionType, query),
    enabled: Boolean(trigger),
    staleTime: 10_000,
  });
  const options = trigger ? suggestions.data ?? [] : [];

  useEffect(() => {
    const element = inputRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, [text]);

  const mutation = useMutation({
    mutationFn: () => {
      // Only mentions whose text is still in the message.
      const used = mentions.filter((mention) => text.includes(`${mention.type === 'order' ? '#' : '@'}${mention.label}`));
      return editing
        ? editMessage(editing.id, { body: text, mentions: used })
        : sendMessage(conversationId, { body: text, mentions: used, files });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CHAT_KEYS.messages(conversationId) });
      queryClient.invalidateQueries({ queryKey: CHAT_KEYS.conversations });
      setError('');
      if (editing) {
        onEditDone();
      } else {
        setText('');
        setMentions([]);
        setFiles([]);
        onSent?.();
      }
    },
    onError: (err) => {
      const { message, fieldErrors } = parseApiError(err, 'Could not send the message.');
      setError(Object.values(fieldErrors)[0] ?? message);
    },
  });

  const canSubmit = !mutation.isPending && (text.trim() !== '' || files.length > 0);

  const handleChange = (event) => {
    const value = event.target.value;
    const caret = event.target.selectionStart;
    const match = TRIGGER.exec(value.slice(0, caret));

    setText(value);
    setTrigger(match ? { prefix: match[1], query: match[2], start: caret - match[2].length - 1 } : null);
    setHighlight(0);

    if (!editing && value.trim() !== '' && Date.now() - lastTyping.current > TYPING_GAP_MS) {
      lastTyping.current = Date.now();
      onTyping?.();
    }
  };

  const pick = (option) => {
    const insert = `${trigger.prefix}${option.label} `;
    const before = text.slice(0, trigger.start);
    const after = text.slice(inputRef.current?.selectionStart ?? text.length);

    setText(`${before}${insert}${after}`);
    setMentions((current) => [
      ...current.filter((mention) => !(mention.type === mentionType && mention.id === option.id)),
      { type: mentionType, id: option.id, label: option.label },
    ]);
    setTrigger(null);

    requestAnimationFrame(() => {
      const position = before.length + insert.length;
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(position, position);
    });
  };

  const handleKeyDown = (event) => {
    if (options.length > 0) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setHighlight((current) => (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        pick(options[highlight] ?? options[0]);
        return;
      }
    }

    if (event.key === 'Escape') {
      if (trigger) setTrigger(null);
      else if (editing) onEditDone();
      return;
    }

    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (canSubmit) mutation.mutate();
    }
  };

  const addFiles = (event) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';

    const next = [...files, ...picked];
    const tooBig = next.find((file) => file.size > MAX_FILE_MB * 1024 * 1024);

    if (tooBig) return setError(`“${tooBig.name}” is larger than ${MAX_FILE_MB} MB.`);

    setError(next.length > MAX_FILES ? `You can attach up to ${MAX_FILES} files.` : '');
    return setFiles(next.slice(0, MAX_FILES));
  };

  if (!canSend) {
    return <p className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-center text-xs text-slate-500">You do not have permission to send messages.</p>;
  }

  return (
    <div className="relative border-t border-slate-200 bg-white p-3">
      {options.length > 0 && (
        <ul className="absolute inset-x-3 bottom-full mb-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {options.map((option, index) => (
            <li key={`${option.id}`}>
              <button
                type="button"
                onMouseDown={(event) => {
                  event.preventDefault(); // keep focus in the textarea
                  pick(option);
                }}
                className={cn('flex w-full items-baseline justify-between gap-3 px-3 py-1.5 text-left text-sm', index === highlight ? 'bg-primary-50' : 'hover:bg-slate-50')}
              >
                <span className="truncate font-medium text-slate-800">
                  {trigger.prefix}
                  {option.label}
                </span>
                {option.sub && <span className="truncate text-xs text-slate-400">{option.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <div className="mb-2 flex items-center justify-between rounded-md bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
          <span>Editing message</span>
          <button type="button" onClick={onEditDone} className="font-semibold hover:underline">
            Cancel
          </button>
        </div>
      )}

      {files.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`} className="flex max-w-full items-center gap-1.5 rounded-full bg-slate-100 py-1 pl-3 pr-1.5 text-xs text-slate-700">
              <span className="truncate">{file.name}</span>
              <span className="shrink-0 text-slate-400">{formatBytes(file.size)}</span>
              <button
                type="button"
                onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                aria-label={`Remove ${file.name}`}
                className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}

      <div className="flex items-end gap-2">
        {!editing && (
          <>
            <input ref={fileRef} type="file" multiple hidden onChange={addFiles} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Attach files"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <Paperclip className="size-5" />
            </button>
          </>
        )}

        <textarea
          ref={inputRef}
          value={text}
          rows={1}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Write a message…  @ mention a person, # an order"
          aria-label="Message"
          maxLength={4000}
          className="max-h-40 min-h-10 w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
        />

        <Button onClick={() => mutation.mutate()} disabled={!canSubmit} loading={mutation.isPending} aria-label={editing ? 'Save message' : 'Send message'}>
          <Send className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}