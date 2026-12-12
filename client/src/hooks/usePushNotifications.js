import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { sendTestPush } from '@/api/devices';
import { NOTIFICATIONS_KEY } from '@/api/notifications';
import { isPushConfigured } from '@/config/firebase';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { disablePush, enablePush, isPushOptedOut, isPushSupported, onForegroundMessage, syncPush } from '@/lib/webPush';

/**
 * Desktop (browser) alerts for the signed-in admin.
 *
 * status: 'unavailable'  not supported here, or Firebase is not configured (render nothing)
 *         'blocked'      the browser blocks notifications for this site
 *         'off'          can be turned on
 *         'connecting'   permission is granted, registering this browser
 *         'on'           registered
 */
function computeStatus({ available, permission, optedOut, registered, failed }) {
  if (!available) return 'unavailable';
  if (permission === 'denied') return 'blocked';
  if (permission === 'granted' && !optedOut && !failed) return registered ? 'on' : 'connecting';
  return 'off';
}

export function usePushNotifications() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const available = isPushSupported() && isPushConfigured;

  const [permission, setPermission] = useState(() => (available ? Notification.permission : 'default'));
  const [optedOut, setOptedOut] = useState(() => isPushOptedOut());
  const [registered, setRegistered] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const status = computeStatus({ available, permission, optedOut, registered, failed });

  // Permission was granted earlier: quietly re-register this browser for whoever is signed in now.
  useEffect(() => {
    if (status !== 'connecting') return undefined;

    let cancelled = false;
    syncPush()
      .then(() => {
        if (!cancelled) setRegistered(true);
      })
      .catch((error) => {
        console.warn('Desktop alerts could not be registered:', error);
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [status]);

  // A message arrived while this tab is focused: refresh the bell at once and say so.
  useEffect(() => {
    if (status !== 'on') return undefined;

    let cancelled = false;
    let unsubscribe = null;

    onForegroundMessage((payload) => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });

      const { title, body } = payload.notification ?? {};
      if (title) toastRef.current.success(body ? `${title}: ${body}` : title);
    })
      .then((off) => {
        if (cancelled) off();
        else unsubscribe = off;
      })
      .catch((error) => console.warn('Could not listen for desktop alerts:', error));

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [status, queryClient]);

  const enable = useCallback(async () => {
    setBusy(true);
    setFailed(false);

    try {
      const result = await enablePush();
      setPermission(result);

      if (result === 'granted') {
        setOptedOut(false);
        setRegistered(true);
        toastRef.current.success('Desktop alerts are on.');
      } else if (result === 'denied') {
        toastRef.current.error('Notifications are blocked. Allow them for this site in your browser settings, then try again.');
      }
    } catch (error) {
      console.warn('Could not turn on desktop alerts:', error);
      // Firebase and browser errors are not HTTP errors, so parseApiError would call them "cannot reach the server".
      toastRef.current.error(
        error?.response ? parseApiError(error, 'Could not turn on desktop alerts.').message : error?.message || 'Could not turn on desktop alerts.'
      );
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);

    try {
      await disablePush();
      setOptedOut(true);
      setRegistered(false);
      toastRef.current.success('Desktop alerts are off for this browser.');
    } finally {
      setBusy(false);
    }
  }, []);

  const sendTest = useCallback(async () => {
    setBusy(true);

    try {
      await sendTestPush();
      toastRef.current.success('Test sent. It should arrive in a few seconds.');
    } catch (error) {
      toastRef.current.error(parseApiError(error, 'Could not send the test notification.').message);
    } finally {
      setBusy(false);
    }
  }, []);

  return { status, busy, enable, disable, sendTest };
}