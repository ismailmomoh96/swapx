import { useState, useEffect, useCallback, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { ShieldCheck, Loader2, AlertCircle, CheckCircle2, RefreshCw, Lock } from 'lucide-react';

const DOJAH_WIDGET_SCRIPT = 'https://widget.dojah.io/widget.js';

let scriptPromise = null;
function loadDojahScript() {
  if (typeof window !== 'undefined' && window.Connect) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = DOJAH_WIDGET_SCRIPT;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { scriptPromise = null; reject(new Error('Failed to load Dojah verification SDK')); };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

// Installs a one-time fetch + XHR interceptor that logs the exact request body
// and response body for any call to Dojah's /api/initialise endpoint.
function installInitialiseLogger() {
  if (window.__dojahInitLogger) return;
  window.__dojahInitLogger = true;
  const log = (label, payload) => console.log(`[Dojah] /api/initialise ${label} →`, payload);
  const isInit = (url) => typeof url === 'string' && url.includes('dojah.io') && url.includes('initialise');

  const origFetch = window.fetch;
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url;
    if (isInit(url) && init?.body) {
      try { log('REQUEST (fetch)', JSON.parse(init.body)); } catch { log('REQUEST (fetch)', init.body); }
    }
    const res = await origFetch(input, init);
    if (isInit(url)) {
      try { const t = await res.clone().text(); try { log(`RESPONSE ${res.status} (fetch)`, JSON.parse(t)); } catch { log(`RESPONSE ${res.status} (fetch)`, t); } } catch {}
    }
    return res;
  };

  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) { this.__dojahUrl = url; return origOpen.call(this, method, url, ...rest); };
  XMLHttpRequest.prototype.send = function (body) {
    if (isInit(this.__dojahUrl)) {
      if (body) { try { log('REQUEST (xhr)', JSON.parse(body)); } catch { log('REQUEST (xhr)', body); } }
      this.addEventListener('load', () => {
        try { const t = this.responseText; try { log(`RESPONSE ${this.status} (xhr)`, JSON.parse(t)); } catch { log(`RESPONSE ${this.status} (xhr)`, t); } } catch {}
      });
    }
    return origSend.call(this, body);
  };
}

export default function DojahKycWidget() {
  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | launching | success | error
  const [errorMsg, setErrorMsg] = useState(null);
  const statusRef = useRef('idle');
  const updateStatus = (s) => { statusRef.current = s; setStatus(s); };

  const fetchConfig = useCallback(async () => {
    setLoadingConfig(true);
    setConfigError(null);
    try {
      const res = await base44.functions.invoke('dojah', { action: 'config' });
      if (res?.error) throw new Error(res.error);
      setConfig(res?.data || null);
    } catch (e) {
      setConfigError(e?.message || 'Failed to load KYC configuration');
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const startVerification = async () => {
    if (!config) return;
    updateStatus('launching');
    setErrorMsg(null);
    try {
      await loadDojahScript();
      installInitialiseLogger();
      const { widgetUrl, widgetId, appId, environment } = config || {};
      console.log({ widget_url: widgetUrl, widget_id: widgetId, app_id: appId, env: environment });
      if (!widgetId) {
        console.log('[Dojah] widget_id is undefined — full backend response:', config);
        throw new Error('widget_id missing from Dojah config');
      }
      const referenceId = 'DJ-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      const options = {
        app_id: config.appId,
        p_key: config.publicKey,
        type: 'custom',
        reference_id: referenceId,
        widget_id: widgetId,
        config: { widget_id: widgetId },
        user_data: { email: config.email },
        metadata: { user_email: config.email, source: 'swapx' },
        onSuccess: async (response) => {
          updateStatus('success');
          try {
            await base44.functions.invoke('dojah', {
              action: 'save-result',
              verificationType: 'widget',
              reference: referenceId,
              status: 'success',
              verifiedData: response?.data || response,
              rawResponse: response,
            });
          } catch { /* best-effort persistence */ }
        },
        onError: (err) => {
          setErrorMsg(typeof err === 'string' ? err : err?.message || 'Verification failed');
          updateStatus('error');
        },
        onClose: () => {
          if (statusRef.current !== 'success') updateStatus('idle');
        },
      };
      console.log('[Dojah] full config before init →', config);
      console.log('[Dojah] Connect options →', options);
      const connect = new window.Connect(options);
      connect.setup();
      connect.open();
    } catch (e) {
      setErrorMsg(e?.message || 'Could not start verification');
      updateStatus('error');
    }
  };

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

  const isSandbox = config?.environment === 'sandbox';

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
        {isSandbox && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 font-medium">
            Sandbox mode
          </span>
        )}
      </div>

      <button
        onClick={startVerification}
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