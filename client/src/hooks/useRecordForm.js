import { useCallback, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Save logic shared by the create/edit modals.
 *
 *   save         (payload) => Promise<savedRecord>
 *   noun         lowercase singular used in messages, e.g. "banner"
 *   onSaved      called with the saved record before the modal closes (e.g. to clean up uploads)
 *   beforeClose  called when the user cancels (not after a successful save)
 *
 * Server validation errors are split per field (`errors`); anything else becomes a toast.
 */
export function useRecordForm({ queryKey, save, noun, isEdit, onClose, onSaved, beforeClose }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const savingRef = useRef(false);
  const [errors, setErrors] = useState({});

  const mutation = useMutation({
    mutationFn: save,
    onSuccess: (saved) => {
      onSaved?.(saved);
      queryClient.invalidateQueries({ queryKey });
      toast.success(`${sentence(noun)} ${isEdit ? 'updated' : 'created'}.`);
      savingRef.current = false;
      onClose();
    },
    onError: (error) => {
      savingRef.current = false;
      const { message, fieldErrors } = parseApiError(error, `Could not save the ${noun}.`);
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) toast.error(message);
    },
  });

  const submit = (payload) => {
    savingRef.current = true;
    mutation.mutate(payload);
  };

  const clearError = (key) => setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));

  // Stable identity: the Modal re-focuses itself whenever its onClose prop changes.
  const close = useCallback(() => {
    if (savingRef.current) return;
    beforeClose?.();
    onClose();
  }, [onClose, beforeClose]);

  return { errors, setErrors, clearError, saving: mutation.isPending, submit, close };
}