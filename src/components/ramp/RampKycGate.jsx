import { useEffect, useState, useRef } from 'react';
import { ShieldCheck, Loader2, AlertCircle, RefreshCw, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useDojahKyc } from '@/hooks/useDojahKyc';

/**
 * In-flow KYC gate rendered by the Buy/Sell tabs.
 *
 * Auto-launches the Dojah Web Widget on mount. The parent decides what
 * happens next:
 *   - onVerified()  → resume the Quidax order creation (KYC succeeded).
 *   - onCancel()     → stop the transaction; no Quidax order is created.
 *
 * If the widget errors, the user may retry or explicitly cancel — we do not
 * auto-stop on a transient error, only on an explicit cancel / widget close
 * during the verification attempt (handled inside the hook).
 */
export default function RampKycGate({ onVerified, onCancel, actionLabel = 'transaction', verificationType = 'personal' }) {
  const [showSuccess, setShowSuccess] = useState(false);
  const verifiedCalled = useRef(false);
  const { status, errorMsg, loadingConfig, configError, launch, fetchConfig } = useDojahKyc({
    verificationType,
    // Dojah reported success → show the transition screen first, then resume.
    onSuccess: () => setShowSuccess(true),
    onClose: () => onCancel?.(),
  });

  // Hold the success state for ~1s, then resume exactly where the user left off.
  useEffect(() => {
    if (!showSuccess) return;
    const t = setTimeout(() => {
      if (verifiedCalled.current) return;
      verifiedCalled.current = true;
      onVerified?.();
    }, 1000);
    return () => clearTimeout(t);
  }, [showSuccess, onVerified]);

  // Auto-launch the Dojah widget as soon as configuration is ready.
  useEffect(() => {
    if (!loadingConfig && !configError && status === 'idle') {
      launch();
    }
  }, [loadingConfig, configError, status, launch]);

  // ── Success transition ─────────────────────────────────────────────────
  // Brief celebratory state before resuming the Quidax flow (no direct jump).
  if (showSuccess || status === 'success') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center py-12 text-center"
      >
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 16 }}
          className="w-16 h-16 rounded-full bg-emerald-500/15 flex items-center justify-center mb-5 ring-4 ring-emerald-500/10"
        >
          <CheckCircle2 className="w-9 h-9 text-emerald-400" />
        </motion.div>
        <h3 className="text-lg font-space font-semibold text-foreground mb-1">Identity Verified</h3>
        <p className="text-sm text-muted-foreground">Preparing your transaction…</p>
        <Loader2 className="w-4 h-4 text-emerald-400/70 animate-spin mt-3" />
      </motion.div>
    );
  }

  // ── Premium loading screen while the secure widget opens ────────────────
  if (status === 'launching') {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="relative w-16 h-16 mb-5">
          <span className="absolute inset-0 rounded-full border-2 border-primary/20" />
          <motion.span
            className="absolute inset-0 rounded-full border-2 border-transparent border-t-primary"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
          />
          <motion.span
            className="absolute inset-1.5 rounded-full border-2 border-transparent border-t-primary/40"
            animate={{ rotate: -360 }}
            transition={{ repeat: Infinity, duration: 1.6, ease: 'linear' }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-primary" />
          </div>
        </div>
        <h3 className="text-base font-space font-semibold text-foreground mb-1">Opening secure identity verification…</h3>
        <p className="text-sm text-muted-foreground">This usually takes a few seconds.</p>
      </div>
    );
  }

  if (loadingConfig) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
        <p className="text-sm text-muted-foreground">Preparing secure verification…</p>
      </div>
    );
  }

  if (configError) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <AlertCircle className="w-10 h-10 text-destructive mb-3" />
        <p className="text-sm font-medium text-foreground mb-1">Verification unavailable</p>
        <p className="text-xs text-muted-foreground mb-4 max-w-xs">{configError}</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <button onClick={() => fetchConfig()} className="inline-flex items-center justify-center gap-2 text-sm text-primary hover:underline">
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
          <button onClick={onCancel} className="text-sm text-muted-foreground hover:underline">Cancel</button>
        </div>
      </div>
    );
  }

  const launching = status === 'launching';

  return (
    <div className="flex flex-col items-center text-center py-4">
      <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center mb-4">
        {launching ? <Loader2 className="w-8 h-8 text-primary animate-spin" /> : <ShieldCheck className="w-8 h-8 text-primary" />}
      </div>
      <h3 className="text-lg font-space font-semibold text-foreground mb-1">Verify your identity</h3>
      <p className="text-sm text-muted-foreground mb-4 max-w-sm">
        Identity verification is required before we can create your {actionLabel}. The Dojah verification window opens automatically — if it didn't, tap the button below.
      </p>

      {status === 'error' && (
        <p className="text-xs text-destructive flex items-center gap-1.5 mb-4">
          <AlertCircle className="w-3.5 h-3.5" /> {errorMsg}
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
        <button
          onClick={launch}
          disabled={launching}
          className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground font-semibold rounded-xl px-6 py-3 hover:bg-primary/90 transition-colors disabled:opacity-60 w-full sm:w-auto"
        >
          {launching ? <><Loader2 className="w-4 h-4 animate-spin" /> Launching…</> : <><ShieldCheck className="w-4 h-4" /> {status === 'error' || status === 'cancelled' ? 'Retry verification' : 'Start verification'}</>}
        </button>
        <button
          onClick={onCancel}
          disabled={launching}
          className="inline-flex items-center justify-center text-sm text-muted-foreground hover:text-foreground px-4 py-3 rounded-xl border border-border hover:border-primary/40 transition-colors w-full sm:w-auto"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}