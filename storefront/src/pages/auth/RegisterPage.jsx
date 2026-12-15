import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthShell from '@/components/auth/AuthShell';
import SocialButtons from '@/components/auth/SocialButtons';
import Field from '@/components/ui/Field';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import PasswordInput from '@/components/ui/PasswordInput';
import TextInput from '@/components/ui/TextInput';
import useAuth from '@/hooks/useAuth';
import usePageTitle from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { EMAIL_RE, MIN_PASSWORD_LENGTH, safeNext } from '@/lib/validators';

function validate(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Enter your name';
  if (!form.email.trim()) errors.email = 'Enter your email';
  else if (!EMAIL_RE.test(form.email.trim())) errors.email = 'Enter a valid email';
  if (form.password.length < MIN_PASSWORD_LENGTH) errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  if (form.passwordConfirmation !== form.password) errors.passwordConfirmation = 'The passwords do not match';
  return errors;
}

export default function RegisterPage() {
  usePageTitle('Create an account');
  const { register } = useAuth();
  const location = useLocation();
  const from = safeNext(location.state?.from);

  const [form, setForm] = useState({ name: '', email: '', password: '', passwordConfirmation: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [emailTaken, setEmailTaken] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
    setEmailTaken(false);
    setSubmitting(true);

    try {
      // On success the signed-in state changes and <GuestRoute> redirects to the account.
      await register({ name: form.name.trim(), email: form.email.trim().toLowerCase(), password: form.password });
    } catch (caught) {
      const parsed = parseApiError(caught, 'Could not create your account. Please try again.');
      setErrors(parsed.fieldErrors);

      if (parsed.status === 409) setEmailTaken(true);
      else if (Object.keys(parsed.fieldErrors).length === 0) setFormError(parsed.message);

      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Track your orders and check out faster."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" state={location.state} className="ac-link">
            Sign in
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {emailTaken && (
          <FormAlert variant="warn">
            An account with this email already exists.{' '}
            <Link to="/login" state={location.state} className="ac-link">
              Sign in
            </Link>{' '}
            or{' '}
            <Link to="/forgot-password" className="ac-link">
              reset your password
            </Link>
            .
          </FormAlert>
        )}
        {formError && <FormAlert>{formError}</FormAlert>}

        <SocialButtons next={from} />

        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Full name" htmlFor="register-name" required error={errors.name}>
            <TextInput id="register-name" name="name" autoComplete="name" maxLength={100} value={form.name} error={errors.name} onChange={(event) => set('name', event.target.value)} />
          </Field>

          <Field label="Email" htmlFor="register-email" required error={errors.email}>
            <TextInput
              id="register-email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              value={form.email}
              error={errors.email}
              onChange={(event) => set('email', event.target.value)}
            />
          </Field>

          <Field label="Password" htmlFor="register-password" required error={errors.password} hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
            <PasswordInput
              id="register-password"
              name="password"
              autoComplete="new-password"
              value={form.password}
              error={errors.password}
              hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
              onChange={(event) => set('password', event.target.value)}
            />
          </Field>

          <Field label="Confirm password" htmlFor="register-confirm" required error={errors.passwordConfirmation}>
            <PasswordInput
              id="register-confirm"
              name="passwordConfirmation"
              autoComplete="new-password"
              value={form.passwordConfirmation}
              error={errors.passwordConfirmation}
              onChange={(event) => set('passwordConfirmation', event.target.value)}
            />
          </Field>

          <LoadingButton type="submit" size="lg" block loading={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </LoadingButton>
        </form>
      </div>
    </AuthShell>
  );
}
