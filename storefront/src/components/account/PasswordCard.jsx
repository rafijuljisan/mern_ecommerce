import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { TWO_FACTOR_KEY, changePassword, setPassword } from '@/api/account';
import Field from '@/components/ui/Field';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import PasswordInput from '@/components/ui/PasswordInput';
import useAuth from '@/hooks/useAuth';
import useToast from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { MIN_PASSWORD_LENGTH } from '@/lib/validators';

const empty = { currentPassword: '', newPassword: '', newPasswordConfirmation: '' };

/**
 * Change the password, or choose a first one when the account was created with Google / Facebook.
 * `hasPassword` comes from the two-factor status (the only place the API says whether a password exists).
 */
export default function PasswordCard({ hasPassword }) {
  const { patchUser } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const save = useMutation({
    mutationFn: hasPassword ? changePassword : setPassword,
    onSuccess: (user) => {
      patchUser(user);
      setForm(empty);
      queryClient.invalidateQueries({ queryKey: TWO_FACTOR_KEY });
      toast.success(hasPassword ? 'Your password has been changed.' : 'Your password has been set.');
    },
    onError: (caught) => {
      const parsed = parseApiError(caught, 'Could not save your password.');
      setErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) setFormError(parsed.message);
    },
  });

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const submit = (event) => {
    event.preventDefault();

    const found = {};
    if (hasPassword && !form.currentPassword) found.currentPassword = 'Enter your current password';
    if (form.newPassword.length < MIN_PASSWORD_LENGTH) found.newPassword = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
    if (form.newPasswordConfirmation !== form.newPassword) found.newPasswordConfirmation = 'The passwords do not match';

    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    save.mutate({
      ...(hasPassword ? { currentPassword: form.currentPassword } : {}),
      newPassword: form.newPassword,
      newPasswordConfirmation: form.newPasswordConfirmation,
    });
  };

  return (
    <section className="sf-panel p-5 sm:p-6" aria-labelledby="password-title">
      <h2 id="password-title" className="text-lg">
        {hasPassword ? 'Change password' : 'Set a password'}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        {hasPassword
          ? 'Choose a strong password you do not use anywhere else. Changing it signs you out on your other devices.'
          : 'You signed up with Google or Facebook. Add a password if you also want to sign in with your email.'}
      </p>

      <form onSubmit={submit} noValidate className="mt-5 max-w-md space-y-4">
        {formError && <FormAlert>{formError}</FormAlert>}

        {hasPassword && (
          <Field label="Current password" htmlFor="password-current" required error={errors.currentPassword}>
            <PasswordInput
              id="password-current"
              name="currentPassword"
              value={form.currentPassword}
              error={errors.currentPassword}
              onChange={(event) => set('currentPassword', event.target.value)}
            />
          </Field>
        )}

        <Field label="New password" htmlFor="password-new" required error={errors.newPassword} hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}>
          <PasswordInput
            id="password-new"
            name="newPassword"
            autoComplete="new-password"
            value={form.newPassword}
            error={errors.newPassword}
            hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
            onChange={(event) => set('newPassword', event.target.value)}
          />
        </Field>

        <Field label="Confirm new password" htmlFor="password-confirm" required error={errors.newPasswordConfirmation}>
          <PasswordInput
            id="password-confirm"
            name="newPasswordConfirmation"
            autoComplete="new-password"
            value={form.newPasswordConfirmation}
            error={errors.newPasswordConfirmation}
            onChange={(event) => set('newPasswordConfirmation', event.target.value)}
          />
        </Field>

        <LoadingButton type="submit" loading={save.isPending}>
          {hasPassword ? 'Change password' : 'Set password'}
        </LoadingButton>
      </form>
    </section>
  );
}
