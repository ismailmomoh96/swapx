import { createHmac } from 'node:crypto';

const API_KEY = Deno.env.get('FIXEDFLOAT_API_KEY');
const API_SECRET = Deno.env.get('FIXEDFLOAT_API_SECRET');
const BASE_URL = 'https://ff.io/api/v2';

const RATE_TTL_MS = 60 * 1000;      // 60 seconds hard TTL for rates
const CCIES_TTL_MS = 5 * 60 * 1000; // 5 minutes for currency list

// Module-level cache: persists across warm requests in the same isolate
const cache = new Map();     // key -> { data, expires }
const lastValid = new Map(); // key -> data (never expires — fallback)
const inFlight = new Map();  // key -> Promise (deduplication)

// Last known-good XML for bestchange — returned if API is temporarily unavailable
let lastValidXml = null;

function cachedFetch(key, ttlMs, fetchFn) {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return Promise.resolve(hit.data);
  if (inFlight.has(key)) return inFlight.get(key);

  const p = fetchFn()
    .then(data => {
      cache.set(key, { data, expires: now + ttlMs });
      lastValid.set(key, data);
      inFlight.delete(key);
      return data;
    })
    .catch(err => {
      inFlight.delete(key);
      const fallback = lastValid.get(key);
      if (fallback !== undefined) {
        console.warn(`[bestchange] API error for "${key}", using stale cache. Error: ${err.message}`);
        return fallback;
      }
      throw err;
    });

  inFlight.set(key, p);
  return p;
}

function sign(body) {
  return createHmac('sha256', API_SECRET).update(body).digest('hex');
}

async function ffRequest(endpoint, params) {
  const body = JSON.stringify(params);
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-API-KEY': API_KEY,
      'X-API-SIGN': sign(body),
    },
    body,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function getRateForPair(fromCcy, toCcy) {
  try {
    const cacheKey = `price:${fromCcy}:${toCcy}`;
    const data = await cachedFetch(cacheKey, RATE_TTL_MS, () => ffRequest('/price', {
      fromCcy,
      toCcy,
      amount: 1,
      direction: 'from',
      type: 'float',
      refcode: 'd8a7z5wb',
    }));
    if (data?.code !== 0 || !data?.data) return null;
    return data.data;
  } catch {
    return null;
  }
}

Deno.serve(async () => {
  try {
    const ccyRes = await cachedFetch('ccies', CCIES_TTL_MS, () => ffRequest('/ccies', {}));

    if (!ccyRes?.data) {
      if (lastValidXml) {
        console.warn('[bestchange] No currency data, serving last valid XML');
        return new Response(lastValidXml, { headers: { 'Content-Type': 'application/xml; charset=UTF-8' } });
      }
      return new Response(`FixedFloat error: ${ccyRes?.msg || 'no data'}`, { status: 502 });
    }

    const currencies = Array.isArray(ccyRes.data)
      ? ccyRes.data
      : Object.values(ccyRes.data);

    if (!currencies.length) {
      if (lastValidXml) return new Response(lastValidXml, { headers: { 'Content-Type': 'application/xml; charset=UTF-8' } });
      return new Response('FixedFloat returned empty currency list', { status: 502 });
    }

    const codes = currencies.map(c => c.code).filter(Boolean);

    // Build all unique pairs
    const pairs = [];
    for (let i = 0; i < codes.length; i++) {
      for (let j = 0; j < codes.length; j++) {
        if (i !== j) pairs.push([codes[i], codes[j]]);
      }
    }

    // Fetch rates in batches of 10 — each pair is individually cached for 60s
    const BATCH_SIZE = 10;
    const results = [];
    for (let i = 0; i < pairs.length; i += BATCH_SIZE) {
      const batch = pairs.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map(([from, to]) =>
          getRateForPair(from, to).then(d => ({ from, to, d }))
        )
      );
      results.push(...batchResults);
    }

    const items = results
      .filter(r => r && r.d)
      .map(({ from, to, d }) => {
        const rate = d.to?.amount ?? 0;
        const reserve = d.to?.amount ?? 0;
        const min = d.from?.min ?? 0;
        const max = d.from?.max ?? 0;
        return `  <item>\n    <from>${from}</from>\n    <to>${to}</to>\n    <in>1</in>\n    <out>${rate}</out>\n    <amount>${reserve}</amount>\n    <min>${min}</min>\n    <max>${max}</max>\n  </item>`;
      });

    if (items.length === 0) {
      if (lastValidXml) {
        console.warn('[bestchange] No valid pairs, serving last valid XML');
        return new Response(lastValidXml, { headers: { 'Content-Type': 'application/xml; charset=UTF-8' } });
      }
      return new Response('No valid exchange pairs returned from FixedFloat', { status: 502 });
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${items.join('\n')}\n</rates>`;
    lastValidXml = xml; // persist for fallback

    return new Response(xml, {
      headers: { 'Content-Type': 'application/xml; charset=UTF-8' },
    });
  } catch (err) {
    console.error('[bestchange] Fatal error:', err.message);
    if (lastValidXml) {
      console.warn('[bestchange] Serving last valid XML due to fatal error');
      return new Response(lastValidXml, { headers: { 'Content-Type': 'application/xml; charset=UTF-8' } });
    }
    return new Response(err.message, { status: 500 });
  }
});