import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import * as authApi from '@/api/auth';
import { AuthContext } from '@/context/auth-context';
import { refreshSession, sessionHint, setSessionExpiredHandler, tokenStore } from '@/lib/api';

/**
 * Signed-in customer for the whole storefront. Guests never wait on it: a browser with no session hint starts
 * out as "unauthenticated", so public pages render immediately.
 *
 * status: 'loading' (restoring a session) | 'authenticated' | 'unauthenticated'
 */
export default function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState(() => ({ user: null, status: sessionHint.has() ? 'loading' : 'unauthenticated' }));

  const signedOut = useCallback(() => {
    tokenStore.set(null);
    sessionHint.clear();
    // Private data only: public data (settings, products) stays cached.
    queryClient.removeQueries({ queryKey: ['account'] });
    setState({ user: null, status: 'unauthenticated' });
  }, [queryClient]);

  const signedIn = useCallback((user) => {
    sessionHint.set();
    setState({ user, status: 'authenticated' });
    return user;
  }, []);

  // Restore the session from the refresh cookie when the page loads.
  useEffect(() => {
    if (state.status !== 'loading') return undefined;

    let active = true;
    refreshSession()
      .then((user) => active && setState({ user, status: 'authenticated' }))
      .catch(() => active && setState({ user: null, status: 'unauthenticated' }));

    return () => {
      active = false;
    };
    // Runs once, for the status the page started with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A request found the session dead (refresh failed): drop to guest.
  useEffect(() => {
    setSessionExpiredHandler(signedOut);
    return () => setSessionExpiredHandler(null);
  }, [signedOut]);

  const login = useCallback(
    async (credentials) => {
      const result = await authApi.login(credentials);
      if (result.twoFactorRequired) return result;
      return { user: signedIn(result.user) };
    },
    [signedIn]
  );

  const completeTwoFactor = useCallback(async (payload) => signedIn(await authApi.completeTwoFactor(payload)), [signedIn]);

  const register = useCallback(async (payload) => signedIn(await authApi.register(payload)), [signedIn]);

  /** Picks up a session that the server just created (after Google / Facebook sign-in). */
  const restore = useCallback(async () => signedIn(await refreshSession()), [signedIn]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      signedOut();
    }
  }, [signedOut]);

  /** Merges changed fields (new name, avatar, ...) into the signed-in user without another request. */
  const patchUser = useCallback((fields) => {
    setState((current) => (current.user ? { ...current, user: { ...current.user, ...fields } } : current));
  }, []);

  const value = useMemo(
    () => ({ ...state, isAuthenticated: state.status === 'authenticated', login, completeTwoFactor, register, restore, logout, patchUser }),
    [state, login, completeTwoFactor, register, restore, logout, patchUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
