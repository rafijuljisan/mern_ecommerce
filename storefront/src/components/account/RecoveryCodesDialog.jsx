import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import Modal from '@/components/ui/Modal';
import useToast from '@/hooks/useToast';

/** Shows the recovery codes once. They are stored hashed, so they can never be shown again. */
export default function RecoveryCodesDialog({ codes, onClose }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const text = codes.join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      toast.error('Copy failed. Select the codes and copy them by hand.');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([`Recovery codes\n\n${text}\n`], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      title="Save your recovery codes"
      description="Each code works once if you lose your phone."
      onClose={onClose}
      dismissible={false}
      footer={
        <LoadingButton size="sm" onClick={onClose}>
          I have saved them
        </LoadingButton>
      }
    >
      <div className="space-y-4">
        <FormAlert variant="warn">This is the only time these codes are shown. Keep them somewhere safe, such as a password manager.</FormAlert>

        <ul className="grid grid-cols-2 gap-2 rounded-control bg-sunken p-3 font-mono text-sm text-ink">
          {codes.map((code) => (
            <li key={code} className="select-all">
              {code}
            </li>
          ))}
        </ul>

        <div className="flex gap-2">
          <LoadingButton variant="ghost" size="sm" onClick={copy}>
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy'}
          </LoadingButton>
          <LoadingButton variant="ghost" size="sm" onClick={download}>
            <Download className="size-4" aria-hidden="true" />
            Download
          </LoadingButton>
        </div>
      </div>
    </Modal>
  );
}
