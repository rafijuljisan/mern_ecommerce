import { useId, useState } from 'react';
import { Check, Copy, Mail, MailX } from 'lucide-react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, TextInput } from '@/components/ui/fields';
import { formatDhakaDateTime } from '@/config/staff';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/utils';

/**
 * Shows the result of creating a one-time password link.
 *   result: { name, email, link: { url, expiresAt, purpose } | null, emailSent }
 */
export default function PasswordLinkDialog({ result, onClose }) {
  const toast = useToast();
  const inputId = useId();
  const [copied, setCopied] = useState(false);
  const { link, emailSent } = result;
  const isInvite = link?.purpose === 'invite';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      toast.success('Link copied.');
    } catch {
      document.getElementById(inputId)?.select();
      toast.error('Copy failed. Select the link and copy it manually.');
    }
  };

  const StatusIcon = emailSent ? Mail : MailX;

  return (
    <Modal
      open
      onClose={onClose}
      title={isInvite ? 'Account setup link' : 'Password link'}
      description={`${result.name} · ${result.email}`}
      footer={
        <Button size="sm" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-4">
        <div
          className={cn(
            'flex items-start gap-2 rounded-md border px-3 py-2 text-sm',
            emailSent ? 'border-green-200 bg-green-50 text-green-800' : 'border-amber-200 bg-amber-50 text-amber-800'
          )}
        >
          <StatusIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {emailSent
              ? `The link was emailed to ${result.email}.`
              : 'Email is not set up or could not be sent, so share this link yourself (for example on WhatsApp).'}
          </span>
        </div>

        {link && (
          <Field
            label="One-time link"
            htmlFor={inputId}
            hint={`Works once and expires ${formatDhakaDateTime(link.expiresAt)}. Creating a new link cancels this one.`}
          >
            <div className="flex gap-2">
              <TextInput
                id={inputId}
                readOnly
                value={link.url}
                className="min-w-0 flex-1"
                inputClassName="font-mono text-xs"
                onFocus={(event) => event.target.select()}
              />
              <Button variant="secondary" size="sm" className="h-9 shrink-0" onClick={copy}>
                {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </Field>
        )}

        {link && (
          <p className="text-xs text-slate-500">
            Anyone who has this link can set the password for this account. Share it only with {result.name}.
          </p>
        )}
      </div>
    </Modal>
  );
}