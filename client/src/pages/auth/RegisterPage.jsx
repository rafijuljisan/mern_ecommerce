import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, User, UserPlus } from 'lucide-react';
import AuthShell from '@/components/auth/AuthShell';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import PasswordField from '@/components/ui/PasswordField';
import PasswordStrength from '@/components/ui/PasswordStrength';
import TextField from '@/components/ui/TextField';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { validateRegister } from '@/lib/validators';

const INITIAL_VALUES = { name: '', email: '', phone: '', password: '', passwordConfirmation: '' };

export default function RegisterPage() {
  usePageTitle('Create account');

  const { register } = useAuth();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const found = validateRegister(values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    setErrors({});
    setSubmitting(true);

    const payload = {
      name: values.name.trim(),
      email: values.email.trim(),
      password: values.password,
    };
    // The API rejects an empty phone string, so only send it when filled in.
    if (values.phone.trim()) payload.phone = values.phone.trim();

    try {
      await register(payload);
    } catch (error) {
      const parsed = parseApiError(error);
      setErrors(parsed.fieldErrors);
      setFormError(Object.keys(parsed.fieldErrors).length === 0 ? parsed.message : '');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="New accounts have no admin access until a super admin assigns a role."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-primary-600 hover:text-primary-700">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError && <Alert variant="error">{formError}</Alert>}

        <TextField
          label="Full name"
          name="name"
          icon={User}
          autoComplete="name"
          autoFocus
          placeholder="Your full name"
          value={values.name}
          onChange={handleChange}
          error={errors.name}
        />

        <TextField
          label="Email"
          name="email"
          type="email"
          icon={Mail}
          autoComplete="username"
          placeholder="you@example.com"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
        />

        <TextField
          label="Mobile number (optional)"
          name="phone"
          type="tel"
          icon={Phone}
          autoComplete="tel"
          placeholder="01712345678"
          value={values.phone}
          onChange={handleChange}
          error={errors.phone}
        />

        <div>
          <PasswordField
            label="Password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={values.password}
            onChange={handleChange}
            error={errors.password}
          />
          <PasswordStrength password={values.password} />
        </div>

        <PasswordField
          label="Confirm password"
          name="passwordConfirmation"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={values.passwordConfirmation}
          onChange={handleChange}
          error={errors.passwordConfirmation}
        />

        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          {!submitting && <UserPlus className="size-4" aria-hidden="true" />}
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  );
}