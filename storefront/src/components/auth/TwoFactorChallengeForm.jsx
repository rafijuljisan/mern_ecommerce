import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import Field from '@/components/ui/Field';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import TextInput from '@/components/ui/TextInput';
import useAuth from '@/hooks/useAuth';
import { parseApiError } from '@/lib/errors';

/** Second step of sign-in: a code from the authenticator app, or a one-time recovery code. */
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
      // On success the signed-in state changes and the page redirects.
      await completeTwoFactor({ challengeToken, ...(useRecovery ? { recoveryCode: value.trim() } : { code: value.trim() }) });
    } catch (caught) {
      const parsed = parseApiError(caught, 'Could not verify the code.');
      // 401 / 423: the sign-in session expired or the account is locked, so the codes cannot work any more.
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
      <p className="flex items-center gap-2 text-sm text-ink-soft">
        <ShieldCheck className="size-4 shrink-0 text-accent-ink" aria-hidden="true" />
        {useRecovery ? 'Enter one of your saved recovery codes.' : 'Enter the 6-digit code from your authenticator app.'}
      </p>

      {error && <FormAlert>{error}</FormAlert>}

      <Field label={useRecovery ? 'Recovery code' : 'Authentication code'} htmlFor="two-factor-code">
        <TextInput
          key={useRecovery ? 'recovery' : 'code'}
          id="two-factor-code"
          name={useRecovery ? 'recoveryCode' : 'code'}
          inputMode={useRecovery ? 'text' : 'numeric'}
          autoComplete="one-time-code"
          autoFocus
          maxLength={useRecovery ? 40 : 7}
          placeholder={useRecovery ? 'XXXXX-XXXXX' : '123456'}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </Field>

      <LoadingButton type="submit" size="lg" block loading={submitting}>
        {submitting ? 'Verifying…' : 'Verify and sign in'}
      </LoadingButton>

      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={toggle} className="ac-link">
          {useRecovery ? 'Use authenticator code' : 'Use a recovery code'}
        </button>
        <button type="button" onClick={onBack} className="text-ink-faint transition-colors hover:text-ink">
          Back to sign in
        </button>
      </div>
    </form>
  );
}
