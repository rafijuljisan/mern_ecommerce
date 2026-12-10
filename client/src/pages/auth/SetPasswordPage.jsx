import { useId, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, KeyRound, Loader2, ShieldAlert } from 'lucide-react';
import { completePasswordSetup, fetchPasswordSetup } from '@/api/auth';
import Button from '@/components/ui/Button';
import { Field, TextInput } from '@/components/ui/fields';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { getPasswordLevel } from '@/lib/validators';
import { cn } from '@/lib/utils';

const LEVELS = [
  { label: 'Too short', bar: 'bg-slate-300' },
  { label: 'Weak', bar: 'bg-red-500' },
  { label: 'Fair', bar: 'bg-amber-500' },
  { label: 'Good', bar: 'bg-lime-500' },
  { label: 'Strong', bar: 'bg-green-600' },
];

function Shell({ children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm">{children}</div>
    </div>
  );
}

function validate({ password, confirmation }) {
  const errors = {};
  if (password.length < 8) errors.password = 'Password must be at least 8 characters';
  else if (password.length > 128) errors.password = 'Password is too long';
  if (!confirmation) errors.confirmation = 'Please confirm your password';
  else if (confirmation !== password) errors.confirmation = 'Passwords do not match';
  return errors;
}

/** Public page behind every one-time link: staff invitations and admin-issued password resets. */
export default function SetPasswordPage() {
  usePageTitle('Set your password');

  const { token } = useParams();
  const formId = useId();
  const [form, setForm] = useState({ password: '', confirmation: '' });
  const [errors, setErrors] = useState({});

  const info = useQuery({
    queryKey: ['password-setup', token],
    queryFn: () => fetchPasswordSetup(token),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const save = useMutation({
    mutationFn: completePasswordSetup,
    onError: (error) => {
      const { message, fieldErrors } = parseApiError(error, 'Could not save your password. Please try again.');
      setErrors(Object.keys(fieldErrors).length ? fieldErrors : { form: message });
    },
  });

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
  };

  const onSubmit = (event) => {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate({ token, password: form.password });
  };

  if (info.isPending) {
    return (
      <Shell>
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Checking your link…
        </div>
      </Shell>
    );
  }

  if (info.isError) {
    return (
      <Shell>
        <div className="text-center">
          <ShieldAlert className="mx-auto size-10 text-amber-500" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">Link not valid</h1>
          <p className="mt-1 text-sm text-slate-600">
            {parseApiError(info.error, 'This link is invalid or has expired.').message}
          </p>
          <Link to="/login" className="mt-5 inline-block text-sm font-semibold text-primary-600 hover:text-primary-700">
            Go to sign in
          </Link>
        </div>
      </Shell>
    );
  }

  if (save.isSuccess) {
    return (
      <Shell>
        <div className="text-center">
          <CheckCircle2 className="mx-auto size-10 text-green-600" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">Password saved</h1>
          <p className="mt-1 text-sm text-slate-600">You can now sign in as {info.data.email}.</p>
          <Link
            to="/login"
            state={{ email: info.data.email }}
            className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-primary-600 px-4 text-sm font-semibold text-white transition hover:bg-primary-700"
          >
            Sign in
          </Link>
        </div>
      </Shell>
    );
  }

  const level = getPasswordLevel(form.password);
  const isInvite = info.data.purpose === 'invite';

  return (
    <Shell>
      <div className="mb-5">
        <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-50 text-primary-600">
          <KeyRound className="size-5" aria-hidden="true" />
        </span>
        <h1 className="mt-3 text-lg font-bold text-slate-900">{isInvite ? `Welcome, ${info.data.name}` : 'Choose a new password'}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {isInvite ? 'Choose a password to activate your staff account.' : 'Your new password replaces the old one and signs you out everywhere.'}
        </p>
      </div>

      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Email" htmlFor={`${formId}-email`}>
          <TextInput id={`${formId}-email`} value={info.data.email} readOnly disabled autoComplete="username" />
        </Field>

        <Field label="New password" required name="password" htmlFor={`${formId}-password`} error={errors.password}>
          <TextInput
            id={`${formId}-password`}
            type="password"
            value={form.password}
            maxLength={128}
            autoComplete="new-password"
            autoFocus
            error={errors.password}
            onChange={(event) => set('password', event.target.value)}
          />
          {form.password && (
            <div className="mt-1.5 flex items-center gap-2" aria-live="polite">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((step) => (
                  <span key={step} className={cn('h-1 flex-1 rounded-full', step <= level ? LEVELS[level].bar : 'bg-slate-200')} />
                ))}
              </div>
              <span className="text-[11px] font-medium text-slate-500">{LEVELS[level].label}</span>
            </div>
          )}
        </Field>

        <Field label="Confirm password" required name="confirmation" htmlFor={`${formId}-confirmation`} error={errors.confirmation}>
          <TextInput
            id={`${formId}-confirmation`}
            type="password"
            value={form.confirmation}
            maxLength={128}
            autoComplete="new-password"
            error={errors.confirmation}
            onChange={(event) => set('confirmation', event.target.value)}
          />
        </Field>

        {errors.form && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {errors.form}
          </p>
        )}

        <Button type="submit" className="w-full" loading={save.isPending}>
          Save password
        </Button>
      </form>
    </Shell>
  );
}