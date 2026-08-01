import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Building2, X, ShieldCheck, ArrowRight } from 'lucide-react';
import { VERIFICATION_TYPES } from '@/config/kycConfig';

const OPTIONS = [
  { value: VERIFICATION_TYPES.PERSONAL, icon: User, title: 'Personal Account', desc: 'For individuals buying or selling crypto.' },
  { value: VERIFICATION_TYPES.BUSINESS, icon: Building2, title: 'Business Account', desc: 'For companies, merchants and institutions.' },
];

/**
 * Verification selection modal — lets the user pick Personal (KYC) or
 * Business (KYB) before launching the matching Dojah widget.
 *
 * Rendered as a fixed overlay; the parent controls `open` and reacts to
 * `onContinue(type)` / `onCancel()`. No verification is started from here.
 */
export default function VerificationTypeModal({ open, onContinue, onCancel }) {
  const [selected, setSelected] = useState(null);

  // Reset the selection each time the modal is opened.
  useEffect(() => { if (open) setSelected(null); }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm"
          onClick={onCancel}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md glass rounded-3xl border border-border shadow-2xl p-6 sm:p-7"
          >
            <button
              onClick={onCancel}
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-primary/15 flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-6 h-6 text-primary" />
              </div>
              <h2 className="text-xl sm:text-2xl font-space font-bold text-foreground">Complete Verification</h2>
            </div>
            <p className="text-sm text-muted-foreground mb-5 mt-3">
              To use Buy and Sell services, please verify your account.
            </p>

            <div className="space-y-3 mb-6">
              {OPTIONS.map((opt) => {
                const active = selected === opt.value;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelected(opt.value)}
                    className={`w-full flex items-center gap-3 p-4 rounded-2xl border text-left transition-all ${
                      active
                        ? 'border-primary bg-primary/10 ring-2 ring-primary/30'
                        : 'border-border bg-secondary/40 hover:border-primary/40 hover:bg-secondary/60'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${active ? 'bg-primary/20 text-primary' : 'bg-secondary text-muted-foreground'}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground">{opt.title}</p>
                      <p className="text-xs text-muted-foreground">{opt.desc}</p>
                    </div>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${active ? 'border-primary bg-primary' : 'border-border'}`}>
                      {active && <div className="w-2 h-2 rounded-full bg-primary-foreground" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={onCancel}
                className="flex-1 inline-flex items-center justify-center text-sm font-medium rounded-xl px-5 py-3 border border-border hover:border-primary/40 hover:bg-secondary/60 transition-colors text-foreground"
              >
                Cancel
              </button>
              <button
                onClick={() => selected && onContinue(selected)}
                disabled={!selected}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground font-semibold rounded-xl px-5 py-3 hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}