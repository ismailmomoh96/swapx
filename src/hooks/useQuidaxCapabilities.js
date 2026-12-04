/**
 * useQuidaxCapabilities — fetches Quidax Ramp merchant capabilities on startup,
 * caches them briefly, and refreshes periodically. Falls back gracefully to
 * the last cached result (or null) so the UI never breaks on an API failure.
 *
 * Returns { capabilities, loading, error, refresh }.
 *
 * capabilities shape (from backend action: 'capabilities'):
 *   {
 *     ok, countries: [{code,name,source}], fiats: [{code,name,source}],
 *     assets: [{code,name,networks,source}],
 *     paymentMethods: { on_ramp: {ngn:[...], ghs:[...]}, off_ramp: {...} },
 *     banks: { NG:[...], GH:[...] },
 *     probedEndpoints: [...], source: 'live' | 'seed+dynamic', fetchedAt
 *   }
 *
 * NOTE: This is the discovery/sync layer only. It is intentionally NOT wired
 * into the existing Buy/Sell dropdowns yet (per the capability-discovery task
 * constraints — no UI/Buy/Sell logic changes). Wiring is the next task.
 */
import { useState, useEffect, useCallback } from 'react';

const CACHE_KEY = 'swapx_quidax_capabilities';
const TTL_MS = 10 * 60 * 1000;       // consider cache fresh for 10 min
const REFRESH_MS = 10 * 60 * 1000;   // periodic background refresh every 10 min

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.fetchedAt ? parsed : null;
  } catch {
    return null;
  }
}

function isFresh(caps) {
  return !!(caps && caps.fetchedAt && Date.now() - new Date(caps.fetchedAt).getTime() < TTL_MS);
}

function writeCache(caps) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(caps)); } catch { /* ignore quota */ }
}

export function useQuidaxCapabilities() {
  const [capabilities, setCapabilities] = useState(() => readCache());
  const [loading, setLoading] = useState(!isFresh(readCache()));
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/.netlify/functions/quidaxRamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'capabilities', params: {} }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Capabilities request failed');
      const caps = json.data ?? json;
      if (caps && caps.ok !== false) {
        writeCache(caps);
        setCapabilities(caps);
        setError(null);
      } else {
        // API returned an error payload — keep any stale cache, surface error.
        setError(caps?.error || 'Capabilities unavailable');
      }
    } catch (e) {
      setError(e?.message || 'Capabilities request failed');
      console.error('[useQuidaxCapabilities] fetch error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  return { capabilities, loading, error, refresh };
}

export default useQuidaxCapabilities;
