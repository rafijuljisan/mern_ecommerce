import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import { useAuth } from '@/hooks/useAuth';
import { parseApiError } from '@/lib/errors';

/** Second step of sign-in: authenticator code, or a one-time recovery code. */
export default function TwoFactorChallengeForm({ challengeToken, onBack, onExpired }) {
  const { completeTwoFactor } = useAuth();
  const [useRecovery, setUseRecovery] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();

    if (!value.trim()) {
      setError(useRecovery ? 'Enter a recovery code' : 'Enter your authentication code');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      // On success the user state changes and <GuestRoute> redirects.
      await completeTwoFactor({ challengeToken, ...(useRecovery ? { recoveryCode: value.trim() } : { code: value.trim() }) });
    } catch (caught) {
      const parsed = parseApiError(caught, 'Could not verify the code.');
      if (parsed.status === 401 || parsed.status === 423) {
        onExpired(parsed.message);
        return;
      }
      setError(parsed.fieldErrors.code ?? parsed.fieldErrors.recoveryCode ?? parsed.message);
      setSubmitting(false);
    }
  };

  const toggle = () => {
    setUseRecovery((current) => !current);
    setValue('');
    setError('');
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {error && <Alert variant="error">{error}</Alert>}

      <TextField
        key={useRecovery ? 'recovery' : 'code'}
        label={useRecovery ? 'Recovery code' : 'Authentication code'}
        name={useRecovery ? 'recoveryCode' : 'code'}
        icon={ShieldCheck}
        inputMode={useRecovery ? 'text' : 'numeric'}
        autoComplete="one-time-code"
        autoFocus
        maxLength={useRecovery ? 40 : 7}
        placeholder={useRecovery ? 'XXXXX-XXXXX' : '123456'}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />

      <Button type="submit" size="lg" className="w-full" loading={submitting}>
        {submitting ? 'Verifying…' : 'Verify and sign in'}
      </Button>

      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={toggle} className="font-semibold text-primary-600 hover:text-primary-700">
          {useRecovery ? 'Use authenticator code' : 'Use a recovery code'}
        </button>
        <button type="button" onClick={onBack} className="text-slate-500 hover:text-slate-800">
          Back to sign in
        </button>
      </div>
    </form>
  );
}