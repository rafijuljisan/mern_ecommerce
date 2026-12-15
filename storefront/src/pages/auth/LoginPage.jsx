import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthShell from '@/components/auth/AuthShell';
import SocialButtons from '@/components/auth/SocialButtons';
import TwoFactorChallengeForm from '@/components/auth/TwoFactorChallengeForm';
import Field from '@/components/ui/Field';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import PasswordInput from '@/components/ui/PasswordInput';
import TextInput from '@/components/ui/TextInput';
import useAuth from '@/hooks/useAuth';
import usePageTitle from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { EMAIL_RE, safeNext } from '@/lib/validators';

function validate(form) {
  const errors = {};
  if (!form.email.trim()) errors.email = 'Enter your email';
  else if (!EMAIL_RE.test(form.email.trim())) errors.email = 'Enter a valid email';
  if (!form.password) errors.password = 'Enter your password';
  return errors;
}

export default function LoginPage() {
  usePageTitle('Sign in');
  const { login } = useAuth();
  const location = useLocation();
  const from = safeNext(location.state?.from);

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(location.state?.error ?? '');
  const [notice, setNotice] = useState(location.state?.notice ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [challengeToken, setChallengeToken] = useState(null);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const submit = async (event) => {
    event.preventDefault();

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setFormError('');
    setNotice('');
    setSubmitting(true);

    try {
      const result = await login({ email: form.email.trim().toLowerCase(), password: form.password });
      // Without two-factor the signed-in state changes and <GuestRoute> redirects.
      if (result.twoFactorRequired) {
        setChallengeToken(result.challengeToken);
        setSubmitting(false);
      }
    } catch (caught) {
      const parsed = parseApiError(caught, 'Could not sign you in. Please try again.');
      setErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) setFormError(parsed.message);
      setSubmitting(false);
    }
  };

  if (challengeToken) {
    return (
      <AuthShell title="Two-step verification" subtitle="One more step to keep your account safe.">
        <TwoFactorChallengeForm
          challengeToken={challengeToken}
          onBack={() => {
            setChallengeToken(null);
            setForm((current) => ({ ...current, password: '' }));
          }}
          onExpired={(message) => {
            setChallengeToken(null);
            setForm((current) => ({ ...current, password: '' }));
            setFormError(message);
          }}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to see your orders and saved details."
      footer={
        <>
          New here?{' '}
          <Link to="/register" state={location.state} className="ac-link">
            Create an account
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {notice && <FormAlert variant="success">{notice}</FormAlert>}
        {formError && <FormAlert>{formError}</FormAlert>}

        <SocialButtons next={from} />

        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Email" htmlFor="login-email" required error={errors.email}>
            <TextInput
              id="login-email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              value={form.email}
              error={errors.email}
              onChange={(event) => set('email', event.target.value)}
            />
          </Field>

          <Field label="Password" htmlFor="login-password" required error={errors.password}>
            <PasswordInput id="login-password" name="password" value={form.password} error={errors.password} onChange={(event) => set('password', event.target.value)} />
          </Field>

          <div className="text-right text-sm">
            <Link to="/forgot-password" className="ac-link">
              Forgot your password?
            </Link>
          </div>

          <LoadingButton type="submit" size="lg" block loading={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </LoadingButton>
        </form>
      </div>
    </AuthShell>
  );
}
