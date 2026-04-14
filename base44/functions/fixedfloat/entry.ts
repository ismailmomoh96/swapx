import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import { createHmac } from 'node:crypto';

const API_KEY = Deno.env.get("FIXEDFLOAT_API_KEY");
const API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const BASE_URL = "https://ff.io/api/v2";

// In-memory cache (persists across requests within same warm isolate)
// key -> { data, expires }  (expires = hard TTL)
// lastValid -> { data } always holds the last successful response (no expiry) for fallback
const cache = new Map();
const lastValid = new Map(); // fallback: never expires
const inFlight = new Map(); // deduplication: key -> Promise

const RATE_TTL_MS = 60 * 1000; // 60 seconds — max 1 API call per pair per minute

function cachedFetch(key, ttlMs, fetchFn) {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expires > now) return Promise.resolve(hit.data);
  // Deduplicate simultaneous requests for the same key
  if (inFlight.has(key)) return inFlight.get(key);
  const p = fetchFn()
    .then(data => {
      cache.set(key, { data, expires: now + ttlMs });
      lastValid.set(key, data); // always persist last good response
      inFlight.delete(key);
      return data;
    })
    .catch(err => {
      inFlight.delete(key);
      // If we have a previous valid response, serve it silently instead of throwing
      const fallback = lastValid.get(key);
      if (fallback !== undefined) {
        console.warn(`[cache] API error for key "${key}", serving stale data. Error: ${err.message}`);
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
    return { code: -1, msg: `FixedFloat API error (HTTP ${res.status}). Please try again later.` };
  }
  return res.json();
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

Deno.serve(async (req) => {
  const { action, params } = await req.json();

  if (action === 'getCurrencies') {
    const data = await cachedFetch('ccies', 5 * 60 * 1000, () => ffRequest('/ccies', {}));
    return Response.json(data);
  }

  if (action === 'getRate') {
    const { fromCcy, toCcy, amount, type } = params;
    const cacheKey = `price:${fromCcy}:${toCcy}:${amount}:${type || 'float'}`;
    const data = await cachedFetch(cacheKey, RATE_TTL_MS, () => ffRequest('/price', {
      fromCcy,
      toCcy,
      amount: parseFloat(amount),
      direction: 'from',
      type: type || 'float',
      refcode: 'd8a7z5wb',
    }));
    return Response.json(data);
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

    // Create order on FixedFloat — this is the only blocking call
    const data = await ffRequest('/create', orderParams);

    if (data?.code === 0 && data?.data) {
      // Fire geo lookup + DB write in background — never blocks the response
      const saveRecord = async () => {
        const geo = await getGeoData(ip_address);
        const fromAmt = parseFloat(fromAmount || amount);
        const toAmt = parseFloat(toAmount || 0);
        // Estimate USD volume from FixedFloat response (from.usd or fallback to 0)
        const volumeUsd = parseFloat(data.data.from?.usd || 0);
        // Profit estimate = afftax% of from amount in USD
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
      // Non-blocking: respond immediately, persist in background
      saveRecord().catch(() => {});
    }

    return Response.json(data);
  }

  if (action === 'getOrder') {
    const { id, token } = params;
    const data = await ffRequest('/order', { id, token });
    return Response.json(data);
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});