import { useState, useCallback, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { DOJAH_BUSINESS_WIDGET_ID } from '@/config/kycConfig';

// Dojah Web Widget SDK — loaded from the official CDN.
// Per docs, do NOT add async/defer (inline use may return undefined); we await onload.
const DOJAH_WIDGET_SCRIPT = 'https://widget.dojah.io/widget.js';

let scriptPromise = null;
function loadDojahScript() {
  if (typeof window !== 'undefined' && window.Connect) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = DOJAH_WIDGET_SCRIPT;
    s.onload = () => resolve();
    s.onerror = () => { scriptPromise = null; reject(new Error('Failed to load Dojah verification SDK')); };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

// One-time interceptor that logs the exact request + response for Dojah's
// /api/initialise call so the network payload can be inspected.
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

/**
 * Reusable Dojah KYC controller.
 *
 * Returns everything needed to launch the Dojah Web Widget and react to its
 * outcome. Used by both the standalone Verify page (DojahKycWidget) and the
 * in-flow KYC gate (RampKycGate) that blocks Buy/Sell order creation.
 *
 * status transitions: idle → launching → success | error | cancelled
 *   - success:  verification completed + result persisted. onSuccess fired.
 *   - error:    Dojah reported an error. onError fired. UI may retry.
 *   - cancelled: widget closed by the user without success.
 *       · closed while "launching" → treated as a true cancel → onClose fired.
 *       · closed after an "error"   → onClose NOT fired (lets the user retry).
 */
export function useDojahKyc({ onSuccess, onError, onClose, verificationType = 'personal' } = {}) {
  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | launching | success | error | cancelled
  const [errorMsg, setErrorMsg] = useState(null);
  const statusRef = useRef('idle');
  const callbacksRef = useRef({ onSuccess, onError, onClose });

  useEffect(() => { callbacksRef.current = { onSuccess, onError, onClose }; });

  const updateStatus = (s) => { statusRef.current = s; setStatus(s); };

  const fetchConfig = useCallback(async () => {
    setLoadingConfig(true);
    setConfigError(null);
    try {
      const res = await fetch('/.netlify/functions/dojah', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'config' }),
      });
      const resData = await res.json();
      if (!res.ok || resData?.error) throw new Error(resData.error || 'Failed to load KYC configuration');
      const { data: { user } } = await supabase.auth.getUser();
      setConfig({ ...resData, email: user?.email });
    } catch (e) {
      setConfigError(e?.message || 'Failed to load KYC configuration');
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  // Fetch configuration once on mount (matches the original widget behavior).
  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const launch = useCallback(async () => {
    updateStatus('launching');
    setErrorMsg(null);
    try {
      // Always fetch a FRESH backend response — do not rely on cached state.
      const invokeRes = await fetch('/.netlify/functions/dojah', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'config' }),
      });
      const freshRes = await invokeRes.json();
      if (!invokeRes.ok || freshRes?.error) throw new Error(freshRes.error || 'Failed to load KYC configuration');
      const { data: { user } } = await supabase.auth.getUser();
      const freshConfig = { ...freshRes, email: user?.email };
      setConfig(freshConfig);

      console.log('FULL CONFIG OBJECT', freshConfig);
      console.log('widgetId', freshConfig.widgetId);

      await loadDojahScript();
      installInitialiseLogger();

      const appId = freshConfig.appId;
      const pKey = freshConfig.publicKey;
      const widgetId = verificationType === 'business' ? DOJAH_BUSINESS_WIDGET_ID : freshConfig.widgetId;
      const referenceId = 'DJ-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);

      // Initialize EXACTLY as documented in the Dojah Web Widget docs:
      // widget_id lives ONLY inside `config` (not as a top-level option).
      const options = {
        app_id: appId,
        p_key: pKey,
        type: 'custom',
        reference_id: referenceId,
        user_data: { email: freshConfig.email },
        metadata: { user_email: freshConfig.email, source: 'swapx' },
        config: { widget_id: widgetId },
        onSuccess: async (response) => {
          updateStatus('success');
          try {
            await fetch('/.netlify/functions/dojah', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'save-result',
                verificationType,
                reference: referenceId,
                dojahReference: response?.data?.id || response?.id || '',
                status: 'success',
                verifiedData: response?.data || response,
                rawResponse: response,
              }),
            });
          } catch { /* best-effort persistence */ }
          callbacksRef.current.onSuccess?.(response, referenceId);
        },
        onError: (err) => {
          const msg = typeof err === 'string' ? err : err?.message || 'Verification failed';
          setErrorMsg(msg);
          updateStatus('error');
          callbacksRef.current.onError?.(msg);
        },
        onClose: () => {
          if (statusRef.current === 'success') return; // ignore close after success
          if (statusRef.current === 'error') { updateStatus('cancelled'); return; } // let user retry
          updateStatus('cancelled');
          callbacksRef.current.onClose?.(); // true cancel
        },
      };

      console.log('OPTIONS SENT TO DOJAH', options);

      const connect = new window.Connect(options);
      connect.setup();
      connect.open();
    } catch (e) {
      const msg = e?.message || 'Could not start verification';
      setErrorMsg(msg);
      updateStatus('error');
      callbacksRef.current.onError?.(msg);
    }
  }, [verificationType]);

  return { config, loadingConfig, configError, status, errorMsg, fetchConfig, launch };
}
