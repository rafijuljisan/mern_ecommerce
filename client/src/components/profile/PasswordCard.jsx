import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { changePassword, setPassword } from '@/api/account';
import Button from '@/components/ui/Button';
import Panel from '@/components/ui/Panel';
import PasswordField from '@/components/ui/PasswordField';
import PasswordStrength from '@/components/ui/PasswordStrength';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

const EMPTY = { currentPassword: '', newPassword: '', newPasswordConfirmation: '' };

function validate(form, hasPassword) {
  const errors = {};
  if (hasPassword && !form.currentPassword) errors.currentPassword = 'Current password is required';
  if (form.newPassword.length < 8) errors.newPassword = 'Password must be at least 8 characters';
  else if (form.newPassword.length > 128) errors.newPassword = 'Password is too long';
  if (!form.newPasswordConfirmation) errors.newPasswordConfirmation = 'Please confirm your new password';
  else if (form.newPasswordConfirmation !== form.newPassword) errors.newPasswordConfirmation = 'The password confirmation does not match.';
  return errors;
}

/** Change password, or set one for accounts created without a password. */
export default function PasswordCard({ hasPassword }) {
  const { patchUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});

  const save = useMutation({
    mutationFn: (payload) => (hasPassword ? changePassword(payload) : setPassword(payload)),
    onSuccess: ({ user, message }) => {
      patchUser(user);
      setForm(EMPTY);
      toast.success(message ?? 'Password saved.');
    },
    onError: (error) => {
      const { message, fieldErrors } = parseApiError(error, 'Could not save the password.');
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) toast.error(message);
    },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  };

  const onSubmit = (event) => {
    event.preventDefault();
    const found = validate(form, hasPassword);
    setErrors(found);
    if (Object.keys(found).length) return;

    save.mutate(
      hasPassword
        ? form
        : { newPassword: form.newPassword, newPasswordConfirmation: form.newPasswordConfirmation }
    );
  };

  return (
    <Panel
      title={hasPassword ? 'Update password' : 'Set a password'}
      description={
        hasPassword
          ? 'Use a long, unique password. Changing it signs you out on every other device.'
          : 'Your account has no password yet. Set one to sign in with your email.'
      }
    >
      <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4">
        {hasPassword && (
          <PasswordField
            label="Current password"
            name="currentPassword"
            autoComplete="current-password"
            value={form.currentPassword}
            onChange={handleChange}
            error={errors.currentPassword}
          />
        )}

        <div>
          <PasswordField
            label="New password"
            name="newPassword"
            autoComplete="new-password"
            value={form.newPassword}
            onChange={handleChange}
            error={errors.newPassword}
          />
          <PasswordStrength password={form.newPassword} />
        </div>

        <PasswordField
          label="Confirm new password"
          name="newPasswordConfirmation"
          autoComplete="new-password"
          value={form.newPasswordConfirmation}
          onChange={handleChange}
          error={errors.newPasswordConfirmation}
        />

        <Button type="submit" size="sm" loading={save.isPending}>
          {hasPassword ? 'Update password' : 'Set password'}
        </Button>
      </form>
    </Panel>
  );
}