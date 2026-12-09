import { useMutation, useQueryClient } from '@tanstack/react-query';
import { applyOrderUpdate } from '@/api/courier';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

/**
 * Mutation for one order action. The API function must resolve { order, message }.
 * onFail(parsedError) replaces the default error toast (used by forms to show field errors).
 */
export function useOrderAction(mutationFn, { fallback = 'The action failed.', onDone, onFail } = {}) {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn,
    onSuccess: ({ order, message }) => {
      applyOrderUpdate(queryClient, order);
      toast.success(message);
      onDone?.(order);
    },
    onError: (error) => {
      const parsed = parseApiError(error, fallback);
      if (onFail) onFail(parsed);
      else toast.error(parsed.message);
    },
  });
}