import { useState, useRef, useCallback } from 'react';
import { ShieldCheck, Loader2, AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';

const DOJAH_SCRIPT_SRC = 'https://dojah.io/dojah-script.js';
const DOJAH_STYLE_HREF = 'https://dojah.io/dojah-style.css';

let scriptPromise = null;
function loadDojahScript() {
  if (window.Dojah) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    // stylesheet
    if (!document.querySelector(`link[href="${DOJAH_STYLE_HREF}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = DOJAH_STYLE_HREF;
      document.head.appendChild(link);
    }
    const s = document.createElement('script');
    s.src = DOJAH_SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Failed to load Dojah SDK'));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/**
 * Dojah KYC widget launcher.
 *
 * Loads the Dojah Web SDK and opens the verification modal in the environment
 * reported by the backend (sandbox or live). On completion, persists the
 * result through the `dojah` backend function.
 *
 * Props:
 *   verificationType  - widget config types, e.g. ['bvn','nin','selfie']
 *   onSuccess         - (result) => void
 *   onError           - (err) => void
 */
export default function DojahKycWidget({
  verificationType = ['bvn', 'nin', 'selfie'],
  onSuccess,
  onError,
}) {
  const { user } = useAuth();
  const [status, setStatus] = useState('idle'); // idle | loading | running | success | error
  const [message, setMessage] = useState('');
  const [environment, setEnvironment] = useState(null);
  const instanceRef = useRef(null);

  const handleStart = useCallback(async () => {
    setStatus('loading');
    setMessage('');
    try {
      // 1. fetch widget config (app id + environment) from backend
      const res = await base44.functions.invoke('dojah', { action: 'config' });
      const cfg = res.data?.data;
      if (!cfg?.appId) {
        throw new Error(res.data?.error || 'Dojah is not configured. Set DOJAH_APP_ID, DOJAH_PUBLIC_KEY, DOJAH_SECRET_KEY and DOJAH_ENV in app settings.');
      }
      setEnvironment(cfg.environment);

      // 2. load SDK
      await loadDojahScript();
      if (!window.Dojah) throw new Error('Dojah SDK failed to initialize');

      // 3. create widget instance
      const dojah = new window.Dojah({
        app_id: cfg.appId,
        type: 'verification',
        config: { verification: verificationType },
        user_data: { email: user?.email || '' },
        publicKey: cfg.publicKey || undefined,
      });
      instanceRef.current = dojah;

      dojah.onSuccess = async (data) => {
        setStatus('success');
        setMessage('Identity verified successfully.');
        try {
          await base44.functions.invoke('dojah', {
            action: 'save-result',
            verificationType: 'widget',
            dojahReference: data?.reference || data?.verification_id || '',
            status: 'success',
            verifiedData: data?.data || data,
            rawResponse: data,
          });
        } catch { /* record persistence is best-effort */ }
        onSuccess?.(data);
      };

      dojah.onError = async (err) => {
        setStatus('error');
        setMessage(err?.message || 'Verification failed. Please try again.');
        try {
          await base44.functions.invoke('dojah', {
            action: 'save-result',
            verificationType: 'widget',
            status: 'failed',
            rawResponse: { error: err?.message || String(err) },
          });
        } catch { /* best-effort */ }
        onError?.(err);
      };

      dojah.onClose = () => {
        setStatus((s) => (s === 'running' ? 'idle' : s));
      };

      setStatus('running');
      dojah.open();
    } catch (err) {
      setStatus('error');
      setMessage(err?.message || 'Unable to start verification.');
      onError?.(err);
    }
  }, [verificationType, user, onSuccess, onError]);

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-secondary/40 border border-border">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
          <ShieldCheck className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-space font-bold text-foreground">Verify your identity</h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            Complete a quick KYC check powered by Dojah. We verify your identity securely — your data is only used for compliance.
          </p>
          {environment && (
            <span className="inline-flex items-center gap-1 mt-2 text-[11px] font-medium px-2 py-0.5 rounded-full border">
              <Lock className="w-3 h-3" />
              {environment === 'live' ? 'Live' : 'Sandbox'} mode
            </span>
          )}
        </div>
      </div>

      {status === 'success' ? (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <p className="text-sm text-emerald-300">{message}</p>
        </div>
      ) : status === 'error' ? (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-destructive/10 border border-destructive/30">
          <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
          <p className="text-sm text-destructive flex-1">{message}</p>
          <Button variant="outline" size="sm" onClick={handleStart}>Retry</Button>
        </div>
      ) : (
        <Button onClick={handleStart} disabled={status === 'loading' || status === 'running'} className="w-full h-12 font-semibold glow-cyan">
          {status === 'loading' || status === 'running'
            ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> {status === 'loading' ? 'Starting…' : 'Verifying…'}</>
            : <><ShieldCheck className="w-4 h-4 mr-2" /> Start Verification</>}
        </Button>
      )}

      <p className="text-[11px] text-muted-foreground text-center">
        Secured by Dojah · Sandbox environment for testing
      </p>
    </div>
  );
}