import { useState } from 'react';
import { Copy, CheckCheck } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

/**
 * RampCopyButton — copies a value to the clipboard and fires a success toast.
 * Used for account numbers, wallet/deposit addresses, memos and references.
 */
export default function RampCopyButton({ value, label, className = '' }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handle = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch {}
      ta.remove();
    }
    setCopied(true);
    toast({
      title: 'Copied!',
      description: label ? `${label} copied to clipboard` : 'Copied to clipboard',
    });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={handle}
      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-primary/10 active:scale-95 transition-all text-xs font-medium flex-shrink-0 ${className}`}
      aria-label={`Copy ${label || 'value'}`}
    >
      {copied
        ? <><CheckCheck className="w-3.5 h-3.5 text-primary" /><span className="text-primary">Copied</span></>
        : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
    </button>
  );
}