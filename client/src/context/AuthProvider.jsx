import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AuthContext } from './auth-context';
import * as authApi from '@/api/auth';
import { refreshSession, setSessionExpiredHandler, tokenStore } from '@/lib/api';
import { unregisterPushToken } from '@/lib/webPush';

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState({ user: null, status: 'loading' });

  const clearSession = useCallback(() => {
    tokenStore.set(null);
    queryClient.clear();
    setState({ user: null, status: 'unauthenticated' });
  }, [queryClient]);

  // Restore the session from the refresh cookie when the app loads.
  useEffect(() => {
    let active = true;

    refreshSession()
      .then((user) => {
        if (active) setState({ user, status: 'authenticated' });
      })
      .catch(() => {
        if (active) setState({ user: null, status: 'unauthenticated' });
      });

    return () => {
      active = false;
    };
  }, []);

  // A failed token refresh anywhere in the app signs the user out.
  useEffect(() => {
    setSessionExpiredHandler(clearSession);
    return () => setSessionExpiredHandler(null);
  }, [clearSession]);

  const login = useCallback(async (credentials) => {
    const result = await authApi.login(credentials);
    if (result.twoFactorRequired) return result; // the sign-in page asks for the code next

    setState({ user: result.user, status: 'authenticated' });
    return result.user;
  }, []);

  const completeTwoFactor = useCallback(async (payload) => {
    const { user } = await authApi.completeTwoFactor(payload);
    setState({ user, status: 'authenticated' });
    return user;
  }, []);

  /** Merges fresh fields (name, avatar, 2FA flag…) into the signed-in user without a reload. */
  const patchUser = useCallback((changes) => {
    setState((current) => (current.user ? { ...current, user: { ...current.user, ...changes } } : current));
  }, []);

  const register = useCallback(async (payload) => {
    const { user } = await authApi.register(payload);
    setState({ user, status: 'authenticated' });
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await unregisterPushToken(); // never throws; must run while the access token is still valid
      await authApi.logout();
    } catch {
      // The cookie is cleared server-side on a best-effort basis; sign out locally regardless.
    }
    clearSession();
  }, [clearSession]);

  const permissions = useMemo(() => new Set(state.user?.permissions ?? []), [state.user]);

  const isSuperAdmin = Boolean(state.user?.isSuperAdmin);

  // Laravel's Gate::before: a super admin passes every check, even without listed permissions.
  const can = useCallback((permission) => isSuperAdmin || permissions.has(permission), [isSuperAdmin, permissions]);
  const canAny = useCallback(
    (...list) => isSuperAdmin || list.some((permission) => permissions.has(permission)),
    [isSuperAdmin, permissions]
  );

  const value = useMemo(
    () => ({
      user: state.user,
      status: state.status,
      isAuthenticated: state.status === 'authenticated',
      login,
      completeTwoFactor,
      patchUser,
      register,
      logout,
      can,
      canAny,
    }),
    [state, login, completeTwoFactor, patchUser, register, logout, can, canAny]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}