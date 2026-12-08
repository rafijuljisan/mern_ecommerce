import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import TextField from './TextField';

export default function PasswordField(props) {
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      icon={Lock}
      {...props}
      type={visible ? 'text' : 'password'}
      rightElement={
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="rounded-md p-2 text-slate-400 transition hover:text-slate-600"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      }
    />
  );
}