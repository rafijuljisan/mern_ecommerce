import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { useToast } from '@/hooks/useToast';

/** Shows the recovery codes once. They are stored hashed, so they cannot be shown again. */
export default function RecoveryCodesDialog({ codes, onClose }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const text = codes.join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      toast.error('Copy failed. Select the codes and copy them manually.');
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
      open
      size="sm"
      onClose={onClose}
      title="Save your recovery codes"
      description="Each code works once if you lose your phone."
      footer={
        <Button size="sm" onClick={onClose}>
          I have saved them
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          This is the only time these codes are shown. Store them somewhere safe, such as a password manager.
        </p>

        <ul className="grid grid-cols-2 gap-2 rounded-md bg-slate-50 p-3 font-mono text-sm text-slate-900">
          {codes.map((code) => (
            <li key={code} className="select-all">
              {code}
            </li>
          ))}
        </ul>

        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={copy}>
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button variant="secondary" size="sm" onClick={download}>
            <Download className="size-4" aria-hidden="true" />
            Download
          </Button>
        </div>
      </div>
    </Modal>
  );
}