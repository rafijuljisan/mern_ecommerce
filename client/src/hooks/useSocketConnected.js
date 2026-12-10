import { useSyncExternalStore } from 'react';
import { isSocketConnected, subscribeConnection } from '@/lib/socket';

/** True while the live connection is up. Queries use it to fall back to polling when it is not. */
export const useSocketConnected = () => useSyncExternalStore(subscribeConnection, isSocketConnected);