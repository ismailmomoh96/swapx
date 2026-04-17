import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const API_KEY = Deno.env.get("FIXEDFLOAT_API_KEY");
const API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const BASE_URL = "https://ff.io/api/v2";

// ─── In-memory cache ──────────────────────────────────────────────────────────
// key -> { data, expires }
const cache = new Map();
// Fallback: last known good response, never cleared
const lastValid = new Map();
// Deduplication: key -> Promise (prevents parallel identical calls)
const inFlight = new Map();

const RATE_TTL_MS = 60 * 1000; // 60s — max 1 FF API call per pair per minute

// ─── Rate limiter: max 5 real FF API calls per minute total ──────────────────
let apiCallsThisMinute = 0;
let apiWindowStart = Date.now();

function canCallApi() {
  const now = Date.now();
  if (now - apiWindowStart >= 60 * 1000) {
    // New minute window
    console.log(`[rate-limiter] Resetting counter. Calls last minute: ${apiCallsThisMinute}`);
    apiCallsThisMinute = 0;
    apiWindowStart = now;
  }
  if (apiCallsThisMinute >= 5) {
    console.warn(`[rate-limiter] Limit reached (${apiCallsThisMinute}/5 per min). Serving from cache.`);
    return false;
  }
  return true;
}

function recordApiCall(endpoint) {
  apiCallsThisMinute++;
  console.log(`[api-call] FF endpoint: ${endpoint} | calls this minute: ${apiCallsThisMinute}/5`);
}

// ─── Background XML builder for bestchange ────────────────────────────────────
// Runs every 60s, populates globalThis.__bestchangeXml from cached price data
// NEVER called by the request handler — background only

async function buildBestchangeXml() {
  try {
    // Get currencies from cache only (no new FF call if already cached)
    const ccyHit = cache.get('ccies');
    if (!ccyHit) {
      console.log('[bestchange-bg] No currency cache yet, skipping XML build');
      return;
    }
    const currencies = Array.isArray(ccyHit.data?.data) ? ccyHit.data.data : Object.values(ccyHit.data?.data || {});
    const codes = currencies.map(c => c.code).filter(Boolean).slice(0, 20); // top 20 only

    const items = [];
    for (const from of codes) {
      for (const to of codes) {
        if (from === to) continue;
        const key = `price:${from}:${to}:1:float`;
        const hit = cache.get(key) || (lastValid.get(key) ? { data: lastValid.get(key) } : null);
        if (!hit) continue;
        const d = hit.data?.data;
        if (!d) continue;
        const rate = d.to?.amount ?? 0;
        const min = d.from?.min ?? 0;
        const max = d.from?.max ?? 0;
        items.push(`  <item>\n    <from>${from}</from>\n    <to>${to}</to>\n    <in>1</in>\n    <out>${rate}</out>\n    <amount>${rate}</amount>\n    <min>${min}</min>\n    <max>${max}</max>\n  </item>`);
      }
    }

    if (items.length > 0) {
      globalThis.__bestchangeXml = `<?xml version="1.0" encoding="UTF-8"?>\n<rates>\n${items.join('\n')}\n</rates>`;
      console.log(`[bestchange-bg] XML updated with ${items.length} pairs`);
    } else {
      console.log('[bestchange-bg] No cached pairs found yet, keeping previous XML');
    }
  } catch (err) {
    console.warn('[bestchange-bg] XML build failed, keeping previous:', err.message);
  }
}

// Run every 60s — purely reads from in-memory cache, never calls FF
setInterval(buildBestchangeXml, 60 * 1000);

// ─── Core helpers ─────────────────────────────────────────────────────────────
function sign(body) {
  return createHmac('sha256', API_SECRET).update(body).digest('hex');
}

async function ffRequest(endpoint, params) {
  if (!canCallApi()) {
    const fallback = lastValid.get(`rate-limited`);
    throw new Error('Rate limit reached');
  }
  recordApiCall(endpoint);

  const body = JSON.stringify(params);
  const signature = sign(body);
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-API-KEY': API_KEY,
      'X-API-SIGN': signature,
    },
    body,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await res.text();
    console.error('[ERROR] FixedFloat non-JSON response:', res.status, text.slice(0, 200));
    throw new Error(`FF HTTP ${res.status}`);
  }

  const json = await res.json();
  // Treat non-zero codes (e.g. banned, error) as failures so cache is used
  if (json?.code !== 0) {
    console.error(`[ERROR] FixedFloat code ${json?.code}: ${json?.msg}`);
    throw new Error(json?.msg || 'FixedFloat API error');
  }
  return json;
}

function cachedFetch(key, ttlMs, fetchFn) {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) {
    console.log(`[cache] HIT for key: ${key}`);
    return Promise.resolve(hit.data);
  }
  if (inFlight.has(key)) return inFlight.get(key);

  const p = fetchFn()
    .then(data => {
      cache.set(key, { data, expires: now + ttlMs });
      lastValid.set(key, data);
      inFlight.delete(key);
      console.log(`[cache] SET for key: ${key}`);
      return data;
    })
    .catch(err => {
      inFlight.delete(key);
      const fallback = lastValid.get(key);
      if (fallback !== undefined) {
        console.warn(`[cache] FALLBACK for key "${key}". Error: ${err.message}`);
        return fallback;
      }
      throw err;
    });

  inFlight.set(key, p);
  return p;
}

function getClientIP(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

async function getGeoData(ip) {
  if (!ip || ip === 'unknown') return {};
  try {
    const res = await fetch(`https://ipapi.co/${ip}/json/`, {
      headers: { 'User-Agent': 'SwapX/1.0' },
    });
    if (!res.ok) return {};
    const data = await res.json();
    return {
      country: data.country_name || null,
      region: data.region || null,
      city: data.city || null,
    };
  } catch {
    return {};
  }
}

// ─── Request handler ──────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  const { action, params } = await req.json();

  if (action === 'getCurrencies') {
    try {
      const data = await cachedFetch('ccies', 5 * 60 * 1000, () => ffRequest('/ccies', {}));
      return Response.json(data);
    } catch {
      const fallback = lastValid.get('ccies');
      if (fallback) return Response.json(fallback);
      return Response.json({ code: -1, msg: 'Rate temporarily unavailable' });
    }
  }

  if (action === 'getRate') {
    const { fromCcy, toCcy, amount, type } = params;
    const cacheKey = `price:${fromCcy}:${toCcy}:${amount}:${type || 'float'}`;
    try {
      const data = await cachedFetch(cacheKey, RATE_TTL_MS, () => ffRequest('/price', {
        fromCcy,
        toCcy,
        amount: parseFloat(amount),
        direction: 'from',
        type: type || 'float',
        refcode: 'd8a7z5wb',
      }));
      return Response.json(data);
    } catch {
      return Response.json({ code: -1, msg: 'Rate temporarily unavailable' });
    }
  }

  if (action === 'createOrder') {
    const base44 = createClientFromRequest(req);
    const { fromCcy, toCcy, amount, type, toAddress, refundAddress, userAgent, language, userId, email, fromAmount, toAmount, refSource } = params;

    const ip_address = getClientIP(req);
    const rateType = type || 'float';
    const afftax = rateType === 'fixed' ? 1.0 : 0.5;

    const orderParams = {
      fromCcy,
      toCcy,
      amount: parseFloat(amount),
      direction: 'from',
      type: rateType,
      toAddress,
      refcode: 'd8a7z5wb',
      afftax,
    };
    if (refundAddress) orderParams.refundAddress = refundAddress;

    // createOrder always calls FF directly (no caching for orders)
    recordApiCall('/create');
    const body = JSON.stringify(orderParams);
    const res = await fetch(`${BASE_URL}/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'X-API-KEY': API_KEY,
        'X-API-SIGN': sign(body),
      },
      body,
    });
    const data = await res.json();

    if (data?.code === 0 && data?.data) {
      const saveRecord = async () => {
        const geo = await getGeoData(ip_address);
        const fromAmt = parseFloat(fromAmount || amount);
        const toAmt = parseFloat(toAmount || 0);
        const volumeUsd = parseFloat(data.data.from?.usd || 0);
        const profitEstimate = volumeUsd * (afftax / 100);
        const orderRecord = {
          order_id: data.data.id,
          token: data.data.token,
          user_id: userId || null,
          from_currency: fromCcy,
          to_currency: toCcy,
          from_amount: fromAmt,
          to_amount: toAmt,
          rate_type: type || 'float',
          deposit_address: data.data.from?.address || null,
          recipient_address: toAddress,
          status: 'NEW',
          expires_at: data.data.time?.expiration ? new Date(data.data.time.expiration * 1000).toISOString() : null,
          ip_address,
          country: geo.country || null,
          region: geo.region || null,
          city: geo.city || null,
          user_agent: userAgent || null,
          language: language || null,
          ref_source: refSource || 'direct',
          order_volume_usd: volumeUsd,
          profit_estimate: profitEstimate,
        };
        if (email) orderRecord.email = email;
        await base44.asServiceRole.entities.SwapOrder.create(orderRecord);
      };
      saveRecord().catch(() => {});
    }

    return Response.json(data);
  }

  if (action === 'getOrder') {
    const { id, token } = params;
    // getOrder is always live (status checks need real data)
    recordApiCall('/order');
    const body = JSON.stringify({ id, token });
    const res = await fetch(`${BASE_URL}/order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'X-API-KEY': API_KEY,
        'X-API-SIGN': sign(body),
      },
      body,
    });
    const data = await res.json();
    return Response.json(data);
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});