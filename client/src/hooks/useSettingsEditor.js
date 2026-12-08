import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { PUBLIC_SETTINGS_KEY, SETTINGS_KEY, deleteSettingImage, saveSettingEntries } from '@/api/settings';
import { IMAGE_KEYS } from '@/config/settingsSchema';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { buildEntries, buildValues, same, validateKeys } from '@/lib/settingsModel';

const OWN_IMAGE = /^settings\/[a-f0-9]{32}$/;

/** Draft/baseline state, dirty tracking, validation and saving for the settings form. */
export function useSettingsEditor(initialList) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [baseline, setBaseline] = useState(() => buildValues(initialList));
  const [draft, setDraft] = useState(baseline);
  const [saving, setSaving] = useState(false);

  const setValue = useCallback((key, value) => setDraft((current) => ({ ...current, [key]: value })), []);
  const setMany = useCallback((patch) => setDraft((current) => ({ ...current, ...patch })), []);
  const discard = useCallback(() => setDraft(baseline), [baseline]);

  const dirtyKeys = useMemo(
    () => Object.keys(draft).filter((key) => !same(draft[key], baseline[key])),
    [draft, baseline]
  );

  const errors = useMemo(() => validateKeys(draft, dirtyKeys), [draft, dirtyKeys]);

  /** Resolves { ok, invalidKeys }. */
  const save = useCallback(async () => {
    if (saving || dirtyKeys.length === 0) return { ok: true, invalidKeys: [] };

    const invalidKeys = Object.keys(errors);
    if (invalidKeys.length > 0) {
      toast.error('Fix the highlighted fields before saving.');
      return { ok: false, invalidKeys };
    }

    const entries = buildEntries(draft, dirtyKeys);
    if (entries.length === 0) return { ok: true, invalidKeys: [] };

    setSaving(true);

    try {
      const list = await saveSettingEntries(entries);
      const next = buildValues(list);

      queryClient.setQueryData(SETTINGS_KEY, list);
      queryClient.invalidateQueries({ queryKey: PUBLIC_SETTINGS_KEY });

      // Images that were replaced or removed are no longer referenced: delete them (best effort).
      for (const key of IMAGE_KEYS) {
        const old = baseline[key];
        if (old && old !== next[key] && OWN_IMAGE.test(old)) deleteSettingImage(old).catch(() => {});
      }

      setBaseline(next);
      setDraft(next);
      toast.success('Settings saved.');
      return { ok: true, invalidKeys: [] };
    } catch (error) {
      toast.error(parseApiError(error, 'Could not save settings.').message);
      return { ok: false, invalidKeys: [] };
    } finally {
      setSaving(false);
    }
  }, [saving, dirtyKeys, errors, draft, baseline, queryClient, toast]);

  return { draft, baseline, dirtyKeys, errors, saving, setValue, setMany, discard, save };
}