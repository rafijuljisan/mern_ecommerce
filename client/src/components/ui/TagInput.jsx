import { useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Chips input: Enter or comma adds a tag, Backspace on an empty box removes the last one. */
export default function TagInput({ value, onChange, max = 30, maxLength = 50, placeholder = 'Add a tag…', error, id }) {
  const [text, setText] = useState('');

  const commit = (raw) => {
    const parts = raw.split(',').map((part) => part.trim()).filter(Boolean);
    if (parts.length === 0) {
      setText('');
      return;
    }

    const next = [...value];
    for (const part of parts) {
      const tag = part.slice(0, maxLength);
      if (next.length < max && !next.some((existing) => existing.toLowerCase() === tag.toLowerCase())) next.push(tag);
    }

    onChange(next);
    setText('');
  };

  return (
    <div
      className={cn(
        'flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border bg-white px-2 py-1 focus-within:ring-2',
        error ? 'border-red-400 focus-within:ring-red-500/20' : 'border-slate-300 focus-within:border-primary-500 focus-within:ring-primary-500/20'
      )}
    >
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded bg-slate-100 py-0.5 pl-2 pr-1 text-xs font-medium text-slate-700">
          {tag}
          <button
            type="button"
            onClick={() => onChange(value.filter((item) => item !== tag))}
            aria-label={`Remove tag ${tag}`}
            className="rounded p-0.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}

      <input
        id={id}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ',') {
            event.preventDefault();
            commit(text);
          } else if (event.key === 'Backspace' && !text && value.length > 0) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => commit(text)}
        placeholder={value.length === 0 ? placeholder : ''}
        disabled={value.length >= max}
        className="h-6 min-w-[8rem] flex-1 border-0 bg-transparent p-0 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0"
      />
    </div>
  );
}