import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, ShieldCheck } from 'lucide-react';

// Guest terms popup: shown after Continue, before creating the order.
// Logged-in users never see this (they ticked at Sign Up).
export default function TermsGateModal({ onClose, onAccept }) {
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/60 backdrop-blur-md px-4 pt-20 pb-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18 }}
        className="relative w-full max-w-md rounded-2xl border border-border bg-card/95 p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/15 p-2.5 text-primary">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-space text-xl font-bold leading-tight">Before you continue</h1>
            <p className="text-sm text-muted-foreground">Please agree to continue with SwapX</p>
          </div>
        </div>

        <label className="mt-6 flex items-start gap-2.5 text-sm text-muted-foreground cursor-pointer select-none">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-primary cursor-pointer"
          />
          <span>
            I agree to the{' '}
            <a href="/terms" target="_blank" rel="noreferrer" className="text-primary font-medium hover:underline">Terms of Service</a>
            {', '}
            <a href="/aml" target="_blank" rel="noreferrer" className="text-primary font-medium hover:underline">AML Policy</a>
            {' '}and{' '}
            <a href="/privacy" target="_blank" rel="noreferrer" className="text-primary font-medium hover:underline">Privacy Policy</a>
          </span>
        </label>

        <button
          type="button"
          disabled={!accepted}
          onClick={onAccept}
          className="mt-6 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          Agree &amp; Continue
        </button>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 h-11 w-full rounded-xl border border-border text-sm font-semibold transition hover:bg-background/60"
        >
          Cancel
        </button>
      </motion.div>
    </div>
  );
}