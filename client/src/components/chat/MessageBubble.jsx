import { Link } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import AttachmentView from '@/components/chat/AttachmentView';
import { formatChatTime } from '@/lib/chat';
import { cn } from '@/lib/utils';

function Segment({ part, mine }) {
  if (part.type === 'user') {
    return (
      <span
        className={cn(
          'rounded px-1 font-semibold',
          part.is_me ? 'bg-amber-200 text-amber-900' : mine ? 'bg-white/20 text-white' : 'bg-primary-50 text-primary-700'
        )}
      >
        @{part.label}
      </span>
    );
  }

  if (part.type === 'order') {
    const chip = cn('rounded px-1 font-semibold', mine ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700');
    const title = [part.customer_name, part.status_label].filter(Boolean).join(' · ');

    return part.linkable ? (
      <Link to={`/orders/${part.id}`} title={title} className={cn(chip, 'underline-offset-2 hover:underline')}>
        #{part.label}
      </Link>
    ) : (
      <span className={chip}>#{part.label}</span>
    );
  }

  return <>{part.value}</>;
}

export default function MessageBubble({ message, showSender, canSend, seenLabel, onEdit, onDelete }) {
  const mine = message.is_mine;

  if (message.is_deleted) {
    return (
      <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
        <p className="rounded-2xl border border-dashed border-slate-300 px-3 py-1.5 text-xs italic text-slate-400">This message was deleted</p>
      </div>
    );
  }

  return (
    <div className={cn('group flex flex-col', mine ? 'items-end' : 'items-start')}>
      {showSender && <span className="mb-0.5 px-1 text-xs font-semibold text-slate-500">{message.sender_name}</span>}

      <div className={cn('flex max-w-[85%] items-end gap-1.5', mine && 'flex-row-reverse')}>
        <div
          className={cn(
            'min-w-0 rounded-2xl px-3 py-2 text-sm shadow-sm',
            mine ? 'rounded-br-md bg-primary-600 text-white' : 'rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200'
          )}
        >
          {message.segments.length > 0 && (
            <p className="whitespace-pre-wrap break-words">
              {message.segments.map((part, index) => (
                <Segment key={index} part={part} mine={mine} />
              ))}
            </p>
          )}

          {message.attachments.length > 0 && (
            <div className={cn('space-y-1.5', message.segments.length > 0 && 'mt-1.5')}>
              {message.attachments.map((attachment) => (
                <AttachmentView key={attachment.id} attachment={attachment} mine={mine} />
              ))}
            </div>
          )}

          <p className={cn('mt-1 text-right text-[10px]', mine ? 'text-primary-100' : 'text-slate-400')}>
            {message.edited && 'edited · '}
            {formatChatTime(message.created_at)}
          </p>
        </div>

        {mine && canSend && (
          <div className="flex gap-0.5 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100">
            <button
              type="button"
              onClick={() => onEdit(message)}
              aria-label="Edit message"
              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <Pencil className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(message)}
              aria-label="Delete message"
              className="rounded p-1 text-slate-400 hover:bg-red-100 hover:text-red-600"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        )}
      </div>

      {seenLabel && <span className="mt-0.5 px-1 text-[11px] text-slate-400">{seenLabel}</span>}
    </div>
  );
}