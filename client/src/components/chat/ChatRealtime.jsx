import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CHAT_KEYS } from '@/api/chat';
import { useAuth } from '@/hooks/useAuth';
import { CHAT_EVENTS, connectSocket, disconnectSocket } from '@/lib/socket';

/**
 * Mounted once in the admin layout. Keeps the socket open and turns server events into query refreshes.
 * Events only say WHAT changed; the data itself is re-read through the authorised REST API. Renders nothing.
 */
export default function ChatRealtime() {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const allowed = can('chat.view');

  useEffect(() => {
    if (!allowed) return undefined;

    const socket = connectSocket();
    let firstConnect = true;

    const refreshLists = () => {
      queryClient.invalidateQueries({ queryKey: CHAT_KEYS.conversations });
      queryClient.invalidateQueries({ queryKey: CHAT_KEYS.unread });
    };

    // A hidden tab must not refetch the open thread: opening the latest page marks it as read.
    const refreshThread = (conversationId) =>
      queryClient.invalidateQueries({
        queryKey: CHAT_KEYS.messages(conversationId),
        refetchType: document.hidden ? 'none' : 'active',
      });

    const onChange = ({ conversationId }) => {
      refreshLists();
      refreshThread(conversationId);
    };

    const handlers = {
      [CHAT_EVENTS.message]: onChange,
      [CHAT_EVENTS.messageUpdated]: onChange,
      [CHAT_EVENTS.messageDeleted]: onChange,
      [CHAT_EVENTS.read]: onChange,
      [CHAT_EVENTS.conversation]: (payload) => {
        onChange(payload);
        queryClient.invalidateQueries({ queryKey: CHAT_KEYS.members(payload.conversationId) });
      },
      // After a dropped connection something may have been missed: refresh everything once.
      connect: () => {
        if (firstConnect) {
          firstConnect = false;
          return;
        }
        queryClient.invalidateQueries({ queryKey: CHAT_KEYS.all });
      },
    };

    Object.entries(handlers).forEach(([event, handler]) => socket.on(event, handler));

    return () => {
      Object.entries(handlers).forEach(([event, handler]) => socket.off(event, handler));
      disconnectSocket();
    };
  }, [allowed, queryClient]);

  return null;
}