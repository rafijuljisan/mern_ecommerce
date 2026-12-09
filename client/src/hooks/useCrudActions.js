import { useCallback, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * State and mutations shared by the simple admin list pages (coupons, banners, shipping zones):
 * the create/edit modal, the delete confirmation and the on/off switches inside the table.
 *
 *   noun    lowercase singular used in messages, e.g. "coupon"
 *   update  (id, changes) => Promise   changes holds only the field that was switched
 *   remove  (id) => Promise
 */
export function useCrudActions({ queryKey, update, remove, noun }) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [editor, setEditor] = useState(null); // { record?: row } while the modal is open
  const [confirm, setConfirm] = useState(null); // row waiting for delete confirmation

  const closeEditor = useCallback(() => setEditor(null), []);
  const closeConfirm = useCallback(() => setConfirm(null), []);

  const toggleMutation = useMutation({
    mutationFn: ({ id, field, value }) => update(id, { [field]: value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    onError: (error) => toast.error(parseApiError(error, `Could not update the ${noun}.`).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => remove(id),
    onSuccess: () => {
      toast.success(`${sentence(noun)} deleted.`);
      setConfirm(null);
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      toast.error(parseApiError(error, `Could not delete the ${noun}.`).message);
      setConfirm(null);
    },
  });

  const pendingKey = toggleMutation.isPending ? `${toggleMutation.variables.id}:${toggleMutation.variables.field}` : null;

  return {
    editor,
    openEditor: setEditor,
    closeEditor,
    confirm,
    askDelete: setConfirm,
    closeConfirm,
    toggle: (row, field) => toggleMutation.mutate({ id: row.id, field, value: !row[field] }),
    isPending: (id, field) => pendingKey === `${id}:${field}`,
    confirmDelete: () => deleteMutation.mutate(confirm.id),
    deleting: deleteMutation.isPending,
  };
}