import { useEffect } from 'react';
import { ShieldCheck, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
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
export default function RampKycGate({ onVerified, onCancel, actionLabel = 'transaction' }) {
  const { status, errorMsg, loadingConfig, configError, launch, fetchConfig } = useDojahKyc({
    onSuccess: () => onVerified?.(),
    onClose: () => onCancel?.(),
  });

  // Auto-launch the Dojah widget as soon as configuration is ready.
  useEffect(() => {
    if (!loadingConfig && !configError && status === 'idle') {
      launch();
    }
  }, [loadingConfig, configError, status, launch]);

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