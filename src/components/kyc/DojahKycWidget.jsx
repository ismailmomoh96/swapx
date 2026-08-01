import { ShieldCheck, Loader2, AlertCircle, CheckCircle2, RefreshCw, Lock } from 'lucide-react';
import { useDojahKyc } from '@/hooks/useDojahKyc';

export default function DojahKycWidget() {
  const { config, loadingConfig, configError, status, errorMsg, fetchConfig, launch } = useDojahKyc();
  const isLive = config?.environment === 'live';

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
        <p className="text-sm text-foreground font-medium mb-1">Verification unavailable</p>
        <p className="text-xs text-muted-foreground mb-4 max-w-xs">{configError}</p>
        <button onClick={fetchConfig} className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <div className="w-14 h-14 rounded-full bg-emerald-500/15 flex items-center justify-center mb-4">
          <CheckCircle2 className="w-8 h-8 text-emerald-400" />
        </div>
        <p className="text-lg font-semibold text-foreground mb-1">Verification complete</p>
        <p className="text-sm text-muted-foreground">Your identity has been verified successfully.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center">
      <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center mb-4">
        <ShieldCheck className="w-8 h-8 text-primary" />
      </div>
      <h2 className="text-xl font-semibold text-foreground mb-2">Verify your identity</h2>
      <p className="text-sm text-muted-foreground mb-5 max-w-sm">
        We partner with Dojah to securely verify your identity (BVN, NIN, selfie). Your data is encrypted and never stored on SwapX.
      </p>

      <div className="flex items-center gap-2 mb-6 text-xs">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground">
          <Lock className="w-3 h-3" /> Bank-grade encryption
        </span>
        {isLive && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">
            Live mode
          </span>
        )}
      </div>

      <button
        onClick={launch}
        disabled={status === 'launching'}
        className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground font-semibold rounded-xl px-6 py-3 hover:bg-primary/90 transition-colors disabled:opacity-60 w-full sm:w-auto"
      >
        {status === 'launching' ? (
          <><Loader2 className="w-4 h-4 animate-spin" /> Launching…</>
        ) : (
          <><ShieldCheck className="w-4 h-4" /> Start verification</>
        )}
      </button>

      {status === 'error' && (
        <p className="mt-4 text-xs text-destructive flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5" /> {errorMsg}
        </p>
      )}
    </div>
  );
}