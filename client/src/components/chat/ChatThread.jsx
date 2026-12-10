import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BellOff, Loader2, Settings, Users } from 'lucide-react';
import { CHAT_KEYS, deleteMessage, fetchMessages } from '@/api/chat';
import Composer from '@/components/chat/Composer';
import ConversationSettingsModal from '@/components/chat/ConversationSettingsModal';
import MessageBubble from '@/components/chat/MessageBubble';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { useSocketConnected } from '@/hooks/useSocketConnected';
import { parseApiError } from '@/lib/errors';
import { CHAT_EVENTS, connectSocket } from '@/lib/socket';

const TYPING_TTL_MS = 4000;

/** One open conversation. Render it with `key={conversationId}` so every conversation starts with a clean state. */
export default function ChatThread({ conversationId, onBack, onClose }) {
  const queryClient = useQueryClient();
  const connected = useSocketConnected();
  const listRef = useRef(null);
  const stickRef = useRef(true); // keep the view pinned to the newest message
  const restoreRef = useRef(null); // scrollHeight before older messages were prepended

  const [older, setOlder] = useState({ items: [], hasMore: null });
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [typing, setTyping] = useState({});

  // Opening the latest page counts as reading it, so a hidden tab never refetches (default refetchIntervalInBackground).
  const query = useQuery({
    queryKey: CHAT_KEYS.messages(conversationId),
    queryFn: () => fetchMessages(conversationId),
    refetchOnWindowFocus: true,
    refetchInterval: connected ? false : 8000,
    retry: (count, error) => error?.response?.status !== 404 && count < 2,
  });

  // Not a member any more (left, removed, group deleted): back to the list.
  useEffect(() => {
    if (query.error?.response?.status === 404) onClose();
  }, [query.error, onClose]);

  const latest = query.data?.messages ?? [];
  const meta = query.data?.meta;
  const latestIds = new Set(latest.map((message) => message.id));
  const messages = [...older.items.filter((message) => !latestIds.has(message.id)), ...latest];
  const hasMore = older.hasMore ?? meta?.has_more ?? false;
  const lastId = messages.at(-1)?.id;

  const typingNames = Object.values(typing).map((entry) => entry.name);

  useEffect(() => {
    const socket = connectSocket();
    const onTyping = (payload) => {
      if (payload.conversationId !== conversationId) return;
      setTyping((current) => ({ ...current, [payload.userId]: { name: payload.name, until: Date.now() + TYPING_TTL_MS } }));
    };

    socket.on(CHAT_EVENTS.typing, onTyping);
    return () => socket.off(CHAT_EVENTS.typing, onTyping);
  }, [conversationId]);

  useEffect(() => {
    if (typingNames.length === 0) return undefined;

    const timer = setInterval(() => {
      setTyping((current) => Object.fromEntries(Object.entries(current).filter(([, entry]) => entry.until > Date.now())));
    }, 1000);
    return () => clearInterval(timer);
  }, [typingNames.length]);

  useLayoutEffect(() => {
    const element = listRef.current;
    if (!element) return;

    if (restoreRef.current !== null) {
      element.scrollTop += element.scrollHeight - restoreRef.current;
      restoreRef.current = null;
    } else if (stickRef.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [messages.length, lastId, typingNames.length]);

  const handleScroll = () => {
    const element = listRef.current;
    stickRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 120;
  };

  const loadOlder = async () => {
    const first = messages[0];
    if (!first || loadingOlder) return;

    setLoadingOlder(true);
    try {
      const page = await fetchMessages(conversationId, { beforeId: first.id });
      restoreRef.current = listRef.current?.scrollHeight ?? null;
      setOlder((current) => ({ items: [...page.messages, ...current.items], hasMore: page.meta.has_more }));
    } finally {
      setLoadingOlder(false);
    }
  };

  const sendTyping = useCallback(() => {
    connectSocket().emit(CHAT_EVENTS.typing, { conversationId });
  }, [conversationId]);

  const startEdit = (message) => setEditing({ id: message.id, text: message.edit?.text ?? '', mentions: message.edit?.mentions ?? [] });

  const confirmDelete = async () => {
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await deleteMessage(deleting.id);
      queryClient.invalidateQueries({ queryKey: CHAT_KEYS.messages(conversationId) });
      queryClient.invalidateQueries({ queryKey: CHAT_KEYS.conversations });
      setDeleting(null);
    } catch (err) {
      setDeleteError(parseApiError(err, 'Could not delete the message.').message);
    } finally {
      setDeleteBusy(false);
    }
  };

  const conversation = meta?.conversation;
  const isGroup = conversation?.is_group;

  return (
    <section className="flex h-full min-h-0 flex-col bg-white">
      <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-3 sm:px-4">
        <button type="button" onClick={onBack} aria-label="Back to conversations" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden">
          <ArrowLeft className="size-5" />
        </button>

        {conversation &&
          (isGroup ? (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
              <Users className="size-4" aria-hidden="true" />
            </span>
          ) : (
            <Avatar name={conversation.name} />
          ))}

        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-1.5 truncate text-sm font-semibold text-slate-900">
            {conversation?.name ?? 'Loading…'}
            {conversation?.is_muted && <BellOff className="size-3.5 shrink-0 text-slate-400" aria-label="Muted" />}
          </h2>
          <p className="truncate text-xs text-slate-500">
            {typingNames.length > 0
              ? `${typingNames.join(', ')} ${typingNames.length > 1 ? 'are' : 'is'} typing…`
              : isGroup
                ? `${conversation.members_count} members`
                : ''}
          </p>
        </div>

        {conversation && (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Conversation settings"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <Settings className="size-5" />
          </button>
        )}
      </header>

      <div ref={listRef} onScroll={handleScroll} className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-slate-50 px-3 py-4 sm:px-4">
        {query.isLoading && <p className="py-10 text-center text-sm text-slate-400">Loading messages…</p>}
        {query.isError && !query.isLoading && query.error?.response?.status !== 404 && (
          <p className="py-10 text-center text-sm text-red-600">{parseApiError(query.error).message}</p>
        )}

        {hasMore && (
          <div className="text-center">
            <Button variant="ghost" size="sm" onClick={loadOlder} loading={loadingOlder}>
              Load older messages
            </Button>
          </div>
        )}

        {query.isSuccess && messages.length === 0 && <p className="py-10 text-center text-sm text-slate-400">No messages yet. Say hello!</p>}

        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const showSender = Boolean(isGroup) && !message.is_mine && previous?.user_id !== message.user_id;
          const seenLabel =
            message.id === meta?.last_own_id && meta.seen_count > 0
              ? meta.other_count > 1
                ? `Seen by ${meta.seen_count}/${meta.other_count}`
                : 'Seen'
              : null;

          return (
            <MessageBubble
              key={message.id}
              message={message}
              showSender={showSender}
              canSend={Boolean(meta?.can_send)}
              seenLabel={seenLabel}
              onEdit={startEdit}
              onDelete={setDeleting}
            />
          );
        })}
      </div>

      <Composer
        key={editing?.id ?? 'new'}
        conversationId={conversationId}
        canSend={Boolean(meta?.can_send)}
        editing={editing}
        onEditDone={() => setEditing(null)}
        onSent={() => {
          stickRef.current = true;
        }}
        onTyping={sendTyping}
      />

      {conversation && (
        <ConversationSettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          conversation={conversation}
          onLeft={onClose}
        />
      )}

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete this message?"
        description="Everyone in the conversation will see “This message was deleted”. Attachments are removed."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleteBusy}>
              Delete
            </Button>
          </>
        }
      >
        {deleteError ? <p className="text-sm text-red-600">{deleteError}</p> : <p className="text-sm text-slate-600">This cannot be undone.</p>}
      </Modal>

      {query.isFetching && !query.isLoading && <Loader2 className="pointer-events-none absolute right-4 top-4 size-4 animate-spin text-slate-300" aria-hidden="true" />}
    </section>
  );
}