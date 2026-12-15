import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import TextInput from '@/components/ui/TextInput';

/** Password field with a show / hide button. */
export default function PasswordInput({ id, error, hint, autoComplete = 'current-password', ...rest }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <TextInput id={id} type={visible ? 'text' : 'password'} error={error} hint={hint} autoComplete={autoComplete} className="pr-11" {...rest} />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-ink-faint transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-none"
      >
        {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );
}
