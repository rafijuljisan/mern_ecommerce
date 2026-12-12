import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogIn, Mail } from 'lucide-react';
import AuthShell from '@/components/auth/AuthShell';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import PasswordField from '@/components/ui/PasswordField';
import TextField from '@/components/ui/TextField';
import TwoFactorChallengeForm from '@/components/auth/TwoFactorChallengeForm';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { validateLogin } from '@/lib/validators';

export default function LoginPage() {
  usePageTitle('Sign in');

  const { login } = useAuth();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [challengeToken, setChallengeToken] = useState(null);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const found = validateLogin(values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      // On success the user state changes and <GuestRoute> redirects.
      const result = await login({ email: values.email.trim(), password: values.password });
      if (result?.twoFactorRequired) {
        setValues((current) => ({ ...current, password: '' }));
        setChallengeToken(result.challengeToken);
      }
    } catch (error) {
      const parsed = parseApiError(error);
      setErrors(parsed.fieldErrors);
      setFormError(Object.keys(parsed.fieldErrors).length === 0 ? parsed.message : '');
    } finally {
      setSubmitting(false);
    }
  };

  if (challengeToken) {
    return (
      <AuthShell title="Two-factor authentication" subtitle="Enter the code from your authenticator app to finish signing in.">
        <TwoFactorChallengeForm
          challengeToken={challengeToken}
          onBack={() => setChallengeToken(null)}
          onExpired={(message) => {
            setChallengeToken(null);
            setFormError(message);
          }}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your account to continue."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-primary-600 hover:text-primary-700">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <Alert variant="error">{formError}</Alert>}

        <TextField
          label="Email"
          name="email"
          type="email"
          icon={Mail}
          autoComplete="username"
          autoFocus
          placeholder="you@example.com"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
        />

        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
        />

        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          {!submitting && <LogIn className="size-4" aria-hidden="true" />}
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  );
}