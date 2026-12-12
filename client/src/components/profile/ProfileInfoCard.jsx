import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import { updateProfile, uploadAvatar } from '@/api/account';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Panel from '@/components/ui/Panel';
import { Field, TextInput } from '@/components/ui/fields';
import { MAX_AVATAR_MB } from '@/config/staff';
import { isBdPhone } from '@/config/customers';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { EMAIL_RE } from '@/lib/validators';

function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Name is required';
  else if (form.name.trim().length > 255) errors.name = 'Name is too long';

  if (!form.email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_RE.test(form.email.trim())) errors.email = 'Enter a valid email';

  if (form.phone.trim() && !isBdPhone(form.phone)) errors.phone = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)';
  return errors;
}

export default function ProfileInfoCard() {
  const { user, patchUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);

  const [form, setForm] = useState({ name: user.name ?? '', email: user.email ?? '', phone: user.phone ?? '' });
  const [errors, setErrors] = useState({});

  const dirty =
    form.name.trim() !== (user.name ?? '') || form.email.trim().toLowerCase() !== (user.email ?? '') || form.phone.trim() !== (user.phone ?? '');

  const save = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      patchUser(updated);
      setForm({ name: updated.name ?? '', email: updated.email ?? '', phone: updated.phone ?? '' });
      toast.success('Profile updated.');
    },
    onError: (error) => {
      const { message, fieldErrors } = parseApiError(error, 'Could not update your profile.');
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) toast.error(message);
    },
  });

  const photo = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: (result) => {
      patchUser(result);
      toast.success('Photo updated.');
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not upload the photo.').message),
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

  const onSubmit = (event) => {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    save.mutate({ name: form.name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim() || null });
  };

  return (
    <Panel title="Profile information" description="Your name, contact details and photo.">
      <div className="mb-5 flex items-center gap-4">
        <Avatar name={user.name} src={user.avatar} size="lg" />
        <div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} tabIndex={-1} />
          <Button variant="secondary" size="sm" loading={photo.isPending} onClick={() => fileRef.current?.click()}>
            <Camera className="size-4" aria-hidden="true" />
            Change photo
          </Button>
          <p className="mt-1 text-xs text-slate-500">JPG, PNG or WebP, up to {MAX_AVATAR_MB} MB.</p>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required name="name" htmlFor="profile-name" error={errors.name}>
            <TextInput id="profile-name" value={form.name} maxLength={255} autoComplete="name" error={errors.name} onChange={(event) => set('name', event.target.value)} />
          </Field>

          <Field label="Phone" name="phone" htmlFor="profile-phone" error={errors.phone}>
            <TextInput id="profile-phone" type="tel" inputMode="tel" value={form.phone} maxLength={30} autoComplete="tel" error={errors.phone} onChange={(event) => set('phone', event.target.value)} />
          </Field>
        </div>

        <Field label="Email" required name="email" htmlFor="profile-email" error={errors.email} hint="You sign in with this address.">
          <TextInput id="profile-email" type="email" value={form.email} maxLength={255} autoComplete="email" error={errors.email} onChange={(event) => set('email', event.target.value)} />
        </Field>

        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={save.isPending} disabled={!dirty}>
            Save changes
          </Button>
        </div>
      </form>
    </Panel>
  );
}