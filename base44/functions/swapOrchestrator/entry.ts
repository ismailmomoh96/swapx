import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';
import { createHmac } from 'node:crypto';

const CN_API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const FF_API_KEY = Deno.env.get("FIXEDFLOAT_API_KEY");
const FF_API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const CN_BASE = "https://api.changenow.io/v2";
const FF_BASE = "https://ff.io/api/v2";

// 10-second in-memory cache
const cache = new Map();
function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > 12000) { cache.delete(key); return null; }
  return entry.data;
}
function cacheSet(key, data) { cache.set(key, { data, ts: Date.now() }); }

// ChangeNOW helpers
async function cnGet(endpoint) {
  const res = await fetch(`${CN_BASE}${endpoint}`, {
    headers: { 'x-changenow-api-key': CN_API_KEY }
  });
  return res.json();
}
async function cnPost(endpoint, body) {
  const res = await fetch(`${CN_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-changenow-api-key': CN_API_KEY },
    body: JSON.stringify(body),
  });
  return res.json();
}

// FixedFloat helpers
function ffSign(body) {
  return createHmac('sha256', FF_API_SECRET).update(body).digest('hex');
}
async function ffPost(endpoint, params) {
  const body = JSON.stringify(params);
  const res = await fetch(`${FF_BASE}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-API-KEY': FF_API_KEY,
      'X-API-SIGN': ffSign(body),
    },
    body,
  });
  return res.json();
}

// Ticker helpers for ChangeNOW (BTC_BEP20 → btc + bep20)
function cnTicker(code) {
  const parts = code.split('_');
  return { currency: parts[0].toLowerCase(), network: parts[1]?.toLowerCase() };
}

function buildCnUrl(base, from, to, extra = '') {
  const f = cnTicker(from);
  const t = cnTicker(to);
  let url = `${base}?fromCurrency=${f.currency}&toCurrency=${t.currency}${extra}`;
  if (f.network) url += `&fromNetwork=${f.network}`;
  if (t.network) url += `&toNetwork=${t.network}`;
  return url;
}

// ─────────────────────────────────────────
// ACTION: getDualRate
// Returns { primary, fallback, activeProvider }
// ─────────────────────────────────────────
async function getDualRate(fromCcy, toCcy, amount, ffType = 'float') {
  const cacheKey = `rate_${fromCcy}_${toCcy}_${amount}_${ffType}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const [cnResult, ffResult] = await Promise.allSettled([
    cnGet(buildCnUrl('/exchange/estimated-amount', fromCcy, toCcy, `&fromAmount=${amount}&flow=standard&type=direct`)),
    ffPost('/price', { fromCcy, toCcy, amount: parseFloat(amount), direction: 'from', type: ffType }),
  ]);

  let primary = null;
  let fallback = null;

  if (cnResult.status === 'fulfilled') {
    const d = cnResult.value;
    if (d?.toAmount) {
      primary = {
        provider: 'changenow',
        toAmount: parseFloat(d.toAmount),
        minAmount: parseFloat(d.minAmount || 0),
        maxAmount: null,
        raw: d,
      };
    }
  }

  if (ffResult.status === 'fulfilled') {
    const d = ffResult.value;
    if (d?.code === 0 && d?.data?.to?.amount) {
      fallback = {
        provider: 'fixedfloat',
        toAmount: parseFloat(d.data.to.amount),
        minAmount: parseFloat(d.data.from.min || 0),
        maxAmount: parseFloat(d.data.from.max || 0),
        raw: d.data,
      };
    }
  }

  const result = { primary, fallback };
  cacheSet(cacheKey, result);
  return result;
}

// ─────────────────────────────────────────
// ACTION: getDualLimits
// Returns { primary, fallback }
// ─────────────────────────────────────────
async function getDualLimits(fromCcy, toCcy, ffType = 'float') {
  const cacheKey = `limits_${fromCcy}_${toCcy}_${ffType}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const [cnResult, ffResult] = await Promise.allSettled([
    cnGet(buildCnUrl('/exchange/min-amount', fromCcy, toCcy, '&flow=standard')),
    ffPost('/price', { fromCcy, toCcy, amount: 1, direction: 'from', type: ffType }),
  ]);

  let primary = null;
  let fallback = null;

  if (cnResult.status === 'fulfilled') {
    const d = cnResult.value;
    if (d?.minAmount != null) {
      primary = { provider: 'changenow', min: parseFloat(d.minAmount), max: null };
    }
  }

  if (ffResult.status === 'fulfilled') {
    const d = ffResult.value;
    if (d?.code === 0 && d?.data?.from) {
      fallback = {
        provider: 'fixedfloat',
        min: parseFloat(d.data.from.min),
        max: parseFloat(d.data.from.max),
      };
    }
  }

  const result = { primary, fallback };
  cacheSet(cacheKey, result);
  return result;
}

// ─────────────────────────────────────────
// ACTION: createOrder
// Tries ChangeNOW first, falls back to FixedFloat
// ─────────────────────────────────────────
async function createOrder({ fromCcy, toCcy, amount, toAddress, refundAddress, ffType, preferredProvider }) {
  // Try ChangeNOW first (unless explicitly using fallback)
  if (preferredProvider !== 'fixedfloat') {
    const f = cnTicker(fromCcy);
    const t = cnTicker(toCcy);
    const body = {
      fromCurrency: f.currency,
      toCurrency: t.currency,
      fromAmount: parseFloat(amount),
      address: toAddress,
      flow: 'standard',
      type: 'direct',
    };
    if (f.network) body.fromNetwork = f.network;
    if (t.network) body.toNetwork = t.network;
    if (refundAddress) body.refundAddress = refundAddress;

    const cnData = await cnPost('/exchange', body).catch(() => null);
    if (cnData && cnData.id && !cnData.error) {
      return { provider: 'changenow', data: cnData };
    }
  }

  // Fallback to FixedFloat
  const ffParams = {
    fromCcy,
    toCcy,
    amount: parseFloat(amount),
    direction: 'from',
    type: ffType || 'float',
    toAddress,
  };
  if (refundAddress) ffParams.refundAddress = refundAddress;
  const ffData = await ffPost('/create', ffParams).catch(() => null);
  if (ffData?.code === 0 && ffData?.data) {
    return { provider: 'fixedfloat', data: ffData.data };
  }

  return null;
}

// ─────────────────────────────────────────
// MAIN HANDLER
// ─────────────────────────────────────────
Deno.serve(async (req) => {
  const { action, params } = await req.json();

  if (action === 'getDualRate') {
    const { fromCcy, toCcy, amount, ffType } = params;
    const result = await getDualRate(fromCcy, toCcy, amount, ffType);
    return Response.json(result);
  }

  if (action === 'getDualLimits') {
    const { fromCcy, toCcy, ffType } = params;
    const result = await getDualLimits(fromCcy, toCcy, ffType);
    return Response.json(result);
  }

  if (action === 'createOrder') {
    const result = await createOrder(params);
    if (result) return Response.json(result);
    return Response.json({ error: 'Both providers failed' }, { status: 502 });
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});