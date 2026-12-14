import { useEffect, useMemo, useRef } from 'react';
import { beaconLead, saveLead } from '@/api/checkout';
import { buildLeadPayload, isValidBdPhone } from '@/lib/checkout';

/**
 * Saves the checkout as an "incomplete order" lead once there is a valid phone number, so staff can
 * call people who leave. Debounced while typing, flushed when the tab is hidden or the drawer closes,
 * and switched off for good once the order is placed (`doneRef.current === true`).
 */
export default function useLeadCapture({ enabled, source, form, lines, doneRef }) {
  const latest = useRef(null);
  const sentKey = useRef('');

  const payload = useMemo(
    () => (lines.length && isValidBdPhone(form.phone) ? buildLeadPayload({ form, lines, source }) : null),
    [form, lines, source]
  );

  useEffect(() => {
    latest.current = payload;
  }, [payload]);

  useEffect(() => {
    if (!enabled || !payload || doneRef.current) return undefined;

    const key = JSON.stringify(payload);
    if (key === sentKey.current) return undefined;

    const timer = setTimeout(() => {
      if (doneRef.current) return;
      sentKey.current = key;
      saveLead(payload);
    }, 1500);

    return () => clearTimeout(timer);
  }, [enabled, payload, doneRef]);

  useEffect(() => {
    if (!enabled) return undefined;

    const flush = () => {
      const pending = latest.current;
      if (!pending || doneRef.current) return;
      const key = JSON.stringify(pending);
      if (key === sentKey.current) return;
      sentKey.current = key;
      beaconLead(pending);
    };
    const onVisibility = () => document.visibilityState === 'hidden' && flush();

    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      flush(); // the drawer closed or the page unmounted
    };
  }, [enabled, doneRef]);
}
