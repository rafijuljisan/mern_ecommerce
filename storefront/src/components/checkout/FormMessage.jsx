import { AlertCircle } from 'lucide-react';

/** Form-level error (anything that is not tied to one input). */
export default function FormMessage({ message }) {
  if (!message) return null;

  return (
    <div className="co-alert" role="alert">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}
