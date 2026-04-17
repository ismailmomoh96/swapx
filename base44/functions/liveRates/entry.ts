// liveRates — fetches rates from FixedFloat, caches for 60s, serves frontend
// Only 1 real API call per minute (enforced by in-memory cache)
// Falls back to last valid data if API fails

import { createHmac } from 'node:crypto';

const API_KEY = Deno.env.get("FIXEDFLOAT_API_KEY");
const API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const BASE_URL = "https://ff.io/api/v2";
const CACHE_TTL_MS = 60 * 1000;

// Key pairs to fetch for the export / frontend
const PAIRS = [
  { from: 'BTC', to: 'USDT' },
  { from: 'ETH', to: 'USDT' },
  { from: 'BTC', to: 'ETH' },
  { from: 'ETH', to: 'BTC' },
  { from: 'BTC', to: 'TRX' },
  { from: 'ETH', to: 'TRX' },
  { from: 'USDT', to: 'BTC' },
  { from: 'USDT', to: 'ETH' },
];

// Static fallback — always valid, used when no live data available
const STATIC_RATES = [
  { from: 'BTC', to: 'USDT', rate: 65000, min: 0.001, max: 10 },
  { from: 'ETH', to: 'USDT', rate: 3200,  min: 0.01,  max: 100 },
];

// In-memory cache: { rates: [...], updatedAt: number } | null
let ratesCache = null;
let lastValid = null;
let fetchInProgress = false;

function sign(body) {
  return createHmac('sha256', API_SECRET).update(body).digest('hex');
}

async function fetchPairRate(from, to) {
  const params = { fromCcy: from, toCcy: to, amount: 1, direction: 'from', type: 'float', refcode: 'd8a7z5wb' };
  const body = JSON.stringify(params);
  const res = await fetch(`${BASE_URL}/price`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-API-KEY': API_KEY,
      'X-API-SIGN': sign(body),
    },
    body,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json?.code !== 0) throw new Error(json?.msg || 'API error');
  const d = json.data;
  return {
    from,
    to,
    rate: d.to?.amount ?? 0,
    min: d.from?.min ?? 0,
    max: d.from?.max ?? 0,
  };
}

async function refreshRates() {
  if (fetchInProgress) return;
  fetchInProgress = true;
  console.log('[liveRates] Fetching fresh rates from FixedFloat...');
  try {
    // Fetch all pairs sequentially to avoid hammering the API
    const results = [];
    for (const { from, to } of PAIRS) {
      try {
        const r = await fetchPairRate(from, to);
        results.push(r);
      } catch (e) {
        console.warn(`[liveRates] Skipped ${from}→${to}: ${e.message}`);
      }
    }
    if (results.length > 0) {
      ratesCache = { rates: results, updatedAt: Date.now() };
      lastValid = ratesCache;
      // Update bestchange XML cache
      globalThis.__bestchangeXml = buildXml(results);
      console.log(`[liveRates] Cache updated with ${results.length} pairs`);
    } else {
      console.warn('[liveRates] No results — keeping last valid cache');
    }
  } catch (err) {
    console.error('[liveRates] Refresh failed:', err.message);
  } finally {
    fetchInProgress = false;
  }
}

function buildXml(rates) {
  const items = rates.map(r => `  <item>
    <from>${r.from}</from>
    <to>${r.to}</to>
    <in>1</in>
    <out>${r.rate}</out>
    <amount>${r.rate}</amount>
    <min>${r.min}</min>
    <max>${r.max}</max>
  </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${items}\n</rates>`;
}

// Background refresh every 60s
setInterval(refreshRates, CACHE_TTL_MS);

Deno.serve(async () => {
  const now = Date.now();
  const cacheStale = !ratesCache || (now - ratesCache.updatedAt) > CACHE_TTL_MS;

  if (cacheStale && !fetchInProgress) {
    await refreshRates();
  }

  const source = ratesCache ?? lastValid;
  if (source) {
    return Response.json({ rates: source.rates, updatedAt: source.updatedAt, source: 'live' });
  }

  // Ultimate fallback: static rates
  console.log('[liveRates] Serving static fallback rates');
  return Response.json({ rates: STATIC_RATES, updatedAt: now, source: 'static' });
});