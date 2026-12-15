import { cn } from '@/lib/utils';

/** <input> (or <textarea> / <select> with `as`) in the storefront's form style. Pass `error` to mark it invalid. */
export default function TextInput({ as: Tag = 'input', id, error, hint, className, ...rest }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return <Tag id={id} aria-invalid={error ? 'true' : undefined} aria-describedby={describedBy} className={cn('ac-input', className)} {...rest} />;
}
