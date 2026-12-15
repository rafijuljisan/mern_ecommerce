import { RotateCw } from 'lucide-react';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import { parseApiError } from '@/lib/errors';

/** Placeholder rows while a list loads. */
export function ListSkeleton({ rows = 3, height = 'h-20' }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={`${height} animate-pulse rounded-card bg-sunken`} />
      ))}
    </div>
  );
}

/** A failed request, with a retry button. */
export function LoadError({ error, onRetry, fallback = 'We could not load this. Please try again.' }) {
  return (
    <div className="sf-panel space-y-4 p-5">
      <FormAlert>{parseApiError(error, fallback).message}</FormAlert>
      <LoadingButton variant="ghost" size="sm" onClick={onRetry}>
        <RotateCw className="size-4" aria-hidden="true" />
        Try again
      </LoadingButton>
    </div>
  );
}
