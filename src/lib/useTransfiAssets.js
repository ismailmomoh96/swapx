/**
 * useTransfiAssets — fetches dynamic asset/payment config from TransFi API.
 * Falls back to static lists if the API is unavailable.
 */
import { useState, useEffect } from 'react';
import { getAllCryptoAssets, getDefaultNetworkForAsset } from '@/config/cryptoConfig';
import { FIAT_CURRENCIES, getDefaultFiatForCountry } from '@/config/fiatConfig';
import { getPaymentMethodsForCountry } from '@/config/paymentMethodsConfig';

// Module-level cache so multiple components share the same fetch
const _moduleCache = {};

async function cachedInvoke(action, params = {}) {
  const key = action + JSON.stringify(params);
  if (_moduleCache[key]) return _moduleCache[key];
  const p = (async () => {
    const res = await fetch('/.netlify/functions/transfi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, params }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error || `TransFi ${action} failed`);
    return { data: json.data ?? json };
  })();
  _moduleCache[key] = p;
  p.catch(() => { delete _moduleCache[key]; }); // remove on error so next mount retries
  return p;
}

/** Returns { cryptos, loading } — array of { symbol, name, networks } */
export function useTransfiCryptos() {
  const [cryptos, setCryptos] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cachedInvoke('getSupportedCryptos')
      .then(res => {
        const items = res.data?.items;
        if (items?.length) setCryptos(items);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Fallback to static config
  const fallback = getAllCryptoAssets().map(a => ({
    symbol:   a.symbol,
    name:     a.name,
    networks: a.networks || [a.symbol],
  }));

  return { cryptos: cryptos || fallback, loading };
}

/** Returns { fiats, loading } — array of { code, name, symbol } */
export function useTransfiFiats() {
  const [fiats, setFiats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cachedInvoke('getSupportedFiats')
      .then(res => {
        const items = res.data?.items;
        if (items?.length) setFiats(items);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const fallback = Object.values(FIAT_CURRENCIES).map(f => ({
    code: f.code, name: f.name, symbol: f.symbol,
  }));

  return { fiats: fiats || fallback, loading };
}

/** Returns { methods, loading } — filtered for a given country */
export function useTransfiPaymentMethods(country) {
  const [methods, setMethods] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!country) { setLoading(false); return; }
    setLoading(true);
    setMethods(null);
    cachedInvoke('getSupportedPaymentMethods', { country })
      .then(res => {
        const items = res.data?.items;
        if (items?.length) setMethods(items);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [country]);

  const fallback = getPaymentMethodsForCountry(country).map(m => ({
    id: m.id, name: m.name,
  }));

  return { methods: methods || fallback, loading };
}

/** Returns { countries, loading } — list of supported ISO country codes */
export function useTransfiCountries() {
  const [countries, setCountries] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cachedInvoke('getSupportedCountries')
      .then(res => {
        const items = res.data?.items;
        if (items?.length) setCountries(items);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return { countries, loading };
}

export { getDefaultFiatForCountry, getDefaultNetworkForAsset };
