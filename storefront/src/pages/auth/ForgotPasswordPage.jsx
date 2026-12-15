import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '@/api/auth';
import AuthShell from '@/components/auth/AuthShell';
import Field from '@/components/ui/Field';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import TextInput from '@/components/ui/TextInput';
import usePageTitle from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { EMAIL_RE } from '@/lib/validators';

export default function ForgotPasswordPage() {
  usePageTitle('Reset your password');

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();

    if (!EMAIL_RE.test(email.trim())) {
      setError('Enter a valid email');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      setSent(await requestPasswordReset(email.trim().toLowerCase()));
    } catch (caught) {
      setError(parseApiError(caught, 'Could not send the reset link. Please try again.').message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your email and we will send you a link to choose a new one."
      footer={
        <Link to="/login" className="ac-link">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <FormAlert variant="success">{sent}</FormAlert>
          <p className="text-sm text-ink-soft">The link works once and expires soon. Check your spam folder if it does not arrive in a few minutes.</p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Email" htmlFor="forgot-email" required error={error}>
            <TextInput
              id="forgot-email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              autoFocus
              value={email}
              error={error}
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
              }}
            />
          </Field>

          <LoadingButton type="submit" size="lg" block loading={submitting}>
            {submitting ? 'Sending…' : 'Send reset link'}
          </LoadingButton>
        </form>
      )}
    </AuthShell>
  );
}
