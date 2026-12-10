import { useQuery } from '@tanstack/react-query';
import { CHAT_KEYS, fetchUnreadCount } from '@/api/chat';
import { useSocketConnected } from '@/hooks/useSocketConnected';

/** Unread total next to "Team Chat" in the sidebar. Live through the socket, polled only while it is down. */
export default function ChatUnreadBadge() {
  const connected = useSocketConnected();
  const { data: count = 0 } = useQuery({
    queryKey: CHAT_KEYS.unread,
    queryFn: fetchUnreadCount,
    refetchInterval: connected ? false : 20_000,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });

  if (count < 1) return null;

  return (
    <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-primary-600 px-1.5 text-[11px] font-semibold leading-5 text-white">
      {count > 99 ? '99+' : count}
    </span>
  );
}