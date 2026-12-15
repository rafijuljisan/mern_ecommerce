import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { completePasswordReset, fetchResetLink } from '@/api/auth';
import AuthShell from '@/components/auth/AuthShell';
import Field from '@/components/ui/Field';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import PageSpinner from '@/components/ui/PageSpinner';
import PasswordInput from '@/components/ui/PasswordInput';
import useAuth from '@/hooks/useAuth';
import usePageTitle from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { MIN_PASSWORD_LENGTH } from '@/lib/validators';

function validate(form) {
  const errors = {};
  if (form.password.length < MIN_PASSWORD_LENGTH) errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  if (form.passwordConfirmation !== form.password) errors.passwordConfirmation = 'The passwords do not match';
  return errors;
}

/** Opened from the "forgot password" email: /reset-password/:token */
export default function ResetPasswordPage() {
  usePageTitle('Choose a new password');
  const { token } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuth();

  const link = useQuery({ queryKey: ['auth', 'reset-link', token], queryFn: () => fetchResetLink(token), retry: false, staleTime: Infinity });

  const [form, setForm] = useState({ password: '', passwordConfirmation: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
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
    setSubmitting(true);

    try {
      await completePasswordReset({ token, password: form.password });
      // The server signed every session out; make this browser agree before showing the sign-in page.
      if (isAuthenticated) await logout();
      navigate('/login', { replace: true, state: { notice: 'Your password has been saved. You can sign in now.' } });
    } catch (caught) {
      const parsed = parseApiError(caught, 'Could not save your password. Please try again.');
      setErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) setFormError(parsed.message);
      setSubmitting(false);
    }
  };

  if (link.isPending) return <PageSpinner />;

  if (link.isError) {
    const invalid = link.error?.response?.status === 404;

    return (
      <AuthShell
        title={invalid ? 'This link has expired' : 'Something went wrong'}
        subtitle={invalid ? 'Reset links work once and expire after a short time.' : parseApiError(link.error).message}
        footer={
          <Link to="/login" className="ac-link">
            Back to sign in
          </Link>
        }
      >
        {invalid ? (
          <Link to="/forgot-password" className="sf-btn sf-btn--primary sf-btn--lg sf-btn--block">
            Get a new link
          </Link>
        ) : (
          <LoadingButton block variant="ghost" onClick={() => link.refetch()}>
            Try again
          </LoadingButton>
        )}
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" subtitle={link.data?.email ? `For ${link.data.email}` : undefined}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {formError && <FormAlert>{formError}</FormAlert>}

        <Field label="New password" htmlFor="reset-password" required error={errors.password}>
          <PasswordInput
            id="reset-password"
            name="password"
            autoComplete="new-password"
            autoFocus
            value={form.password}
            error={errors.password}
            onChange={(event) => set('password', event.target.value)}
          />
        </Field>

        <Field label="Confirm new password" htmlFor="reset-confirm" required error={errors.passwordConfirmation}>
          <PasswordInput
            id="reset-confirm"
            name="passwordConfirmation"
            autoComplete="new-password"
            value={form.passwordConfirmation}
            error={errors.passwordConfirmation}
            onChange={(event) => set('passwordConfirmation', event.target.value)}
          />
        </Field>

        <LoadingButton type="submit" size="lg" block loading={submitting}>
          {submitting ? 'Saving…' : 'Save password'}
        </LoadingButton>
      </form>
    </AuthShell>
  );
}
