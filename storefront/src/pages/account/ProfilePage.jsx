import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import { updateProfile, uploadAvatar } from '@/api/account';
import UserAvatar from '@/components/account/UserAvatar';
import Field from '@/components/ui/Field';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import TextInput from '@/components/ui/TextInput';
import useAuth from '@/hooks/useAuth';
import usePageTitle from '@/hooks/usePageTitle';
import useToast from '@/hooks/useToast';
import { isValidBdPhone } from '@/lib/checkout';
import { parseApiError } from '@/lib/errors';
import { EMAIL_RE } from '@/lib/validators';

const MAX_AVATAR_MB = 2;

function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Enter your name';
  else if (form.name.trim().length > 255) errors.name = 'That name is too long';

  if (!form.email.trim()) errors.email = 'Enter your email';
  else if (!EMAIL_RE.test(form.email.trim())) errors.email = 'Enter a valid email';

  if (form.phone.trim() && !isValidBdPhone(form.phone)) errors.phone = 'Enter a valid mobile number (01XXXXXXXXX)';
  return errors;
}

export default function ProfilePage() {
  usePageTitle('My profile');
  const { user, patchUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);

  const [form, setForm] = useState({ name: user.name ?? '', email: user.email ?? '', phone: user.phone ?? '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const dirty =
    form.name.trim() !== (user.name ?? '') || form.email.trim().toLowerCase() !== (user.email ?? '') || form.phone.trim() !== (user.phone ?? '');

  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      patchUser(updated);
      setForm({ name: updated.name ?? '', email: updated.email ?? '', phone: updated.phone ?? '' });
      toast.success('Your profile has been updated.');
    },
    onError: (caught) => {
      const parsed = parseApiError(caught, 'Could not update your profile.');
      setErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) setFormError(parsed.message);
    },
  });

  const photo = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: (result) => {
      patchUser(result);
      toast.success('Your photo has been updated.');
    },
    onError: (caught) => toast.error(parseApiError(caught, 'Could not upload the photo.').message),
  });

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const onFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_AVATAR_MB * 1024 * 1024) {
      toast.error(`The photo must be ${MAX_AVATAR_MB} MB or smaller.`);
      return;
    }
    photo.mutate(file);
  };

  const submit = (event) => {
    event.preventDefault();

    const found = validate(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    save.mutate({ name: form.name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim() || null });
  };

  return (
    <section className="sf-panel p-5 sm:p-6" aria-labelledby="profile-title">
      <h2 id="profile-title" className="text-lg">
        Profile
      </h2>
      <p className="mt-1 text-sm text-ink-soft">Your name, contact details and photo.</p>

      <div className="mt-5 flex items-center gap-4">
        <UserAvatar user={user} className="size-16" />
        <div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} tabIndex={-1} />
          <LoadingButton variant="ghost" size="sm" loading={photo.isPending} onClick={() => fileRef.current?.click()}>
            <Camera className="size-4" aria-hidden="true" />
            Change photo
          </LoadingButton>
          <p className="mt-1.5 text-xs text-ink-faint">JPG, PNG or WebP, up to {MAX_AVATAR_MB} MB.</p>
        </div>
      </div>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {formError && <FormAlert>{formError}</FormAlert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="profile-name" required error={errors.name}>
            <TextInput id="profile-name" name="name" autoComplete="name" maxLength={255} value={form.name} error={errors.name} onChange={(event) => set('name', event.target.value)} />
          </Field>

          <Field label="Mobile number" htmlFor="profile-phone" error={errors.phone}>
            <TextInput
              id="profile-phone"
              type="tel"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              maxLength={30}
              placeholder="01XXXXXXXXX"
              value={form.phone}
              error={errors.phone}
              onChange={(event) => set('phone', event.target.value)}
            />
          </Field>
        </div>

        <Field label="Email" htmlFor="profile-email" required error={errors.email} hint="You sign in with this address.">
          <TextInput
            id="profile-email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            maxLength={255}
            value={form.email}
            error={errors.email}
            hint="You sign in with this address."
            onChange={(event) => set('email', event.target.value)}
          />
        </Field>

        <div className="flex justify-end">
          <LoadingButton type="submit" loading={save.isPending} disabled={!dirty}>
            Save changes
          </LoadingButton>
        </div>
      </form>
    </section>
  );
}
