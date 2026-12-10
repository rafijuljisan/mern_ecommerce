import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MessageSquarePlus, MessagesSquare } from 'lucide-react';
import { CHAT_KEYS, fetchConversations } from '@/api/chat';
import ChatThread from '@/components/chat/ChatThread';
import ConversationList from '@/components/chat/ConversationList';
import NewChatModal from '@/components/chat/NewChatModal';
import Button from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { useSocketConnected } from '@/hooks/useSocketConnected';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

export default function ChatPage() {
  const { can } = useAuth();
  const connected = useSocketConnected();
  const [params, setParams] = useSearchParams();
  const [newOpen, setNewOpen] = useState(false);

  const activeId = Number(params.get('c')) || null; // same ?c=<id> link style as the Laravel page
  const canStart = can('chat.start-direct') || can('chat.create-group');

  const list = useQuery({
    queryKey: CHAT_KEYS.conversations,
    queryFn: fetchConversations,
    refetchOnWindowFocus: true,
    refetchInterval: connected ? false : 15_000,
  });

  const open = useCallback((id) => setParams({ c: String(id) }), [setParams]);
  const back = useCallback(() => setParams({}), [setParams]);
  const close = useCallback(() => setParams({}, { replace: true }), [setParams]);

  return (
    <div className="flex h-[calc(100dvh-5.5rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:h-[calc(100dvh-6.5rem)]">
      <aside className={cn('w-full shrink-0 flex-col border-r border-slate-200 lg:flex lg:w-80', activeId ? 'hidden' : 'flex')}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <h1 className="text-base font-semibold text-slate-900">Team Chat</h1>
            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span className={cn('size-1.5 rounded-full', connected ? 'bg-green-500' : 'bg-amber-400')} aria-hidden="true" />
              {connected ? 'Live' : 'Reconnecting…'}
            </p>
          </div>
          {canStart && (
            <Button size="sm" onClick={() => setNewOpen(true)}>
              <MessageSquarePlus className="size-4" aria-hidden="true" />
              New chat
            </Button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {list.isError ? (
            <p className="p-6 text-center text-sm text-red-600">{parseApiError(list.error).message}</p>
          ) : (
            <ConversationList items={list.data ?? []} activeId={activeId} loading={list.isLoading} onSelect={open} />
          )}
        </div>
      </aside>

      <div className={cn('relative min-w-0 flex-1', activeId ? 'block' : 'hidden lg:block')}>
        {activeId ? (
          <ChatThread key={activeId} conversationId={activeId} onBack={back} onClose={close} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
            <MessagesSquare className="size-10" aria-hidden="true" />
            <p className="text-sm">Pick a conversation to start chatting.</p>
          </div>
        )}
      </div>

      {newOpen && (
        <NewChatModal
          onClose={() => setNewOpen(false)}
          onOpened={(id) => {
            setNewOpen(false);
            open(id);
          }}
        />
      )}
    </div>
  );
}