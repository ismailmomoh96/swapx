// providerRouter — Multi-provider abstraction layer
// Routes swap operations to the correct backend provider.
// Frontend always calls THIS function — never a provider directly.
//
// Current routing: provider = "changenow" (default)
// Future-ready for: fixedfloat | auto-routing | geo-routing | best-rate
//
// Unified response shape for createOrder:
// { provider, orderId, token, depositAddress, expectedAmount, receiveAmount, expiresAt, status }

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

// ── Provider config ───────────────────────────────────────────────────────────
const ACTIVE_PROVIDER = 'changenow'; // <-- switch here to change provider

const CN_API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const CN_BASE    = "https://api.changenow.io/v2";

const FF_API_KEY    = Deno.env.get("FIXEDFLOAT_API_KEY");
const FF_API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const FF_BASE       = "https://ff.io/api/v2";

function getClientIP(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

async function getGeoData(ip) {
  if (!ip || ip === 'unknown') return {};
  try {
    const res = await fetch(`https://ipapi.co/${ip}/json/`, { headers: { 'User-Agent': 'SwapX/1.0' } });
    if (!res.ok) return {};
    const d = await res.json();
    return { country: d.country_name || null, region: d.region || null, city: d.city || null };
  } catch { return {}; }
}

// ── ChangeNOW provider ────────────────────────────────────────────────────────
const cn = {
  headers: () => ({ 'Content-Type': 'application/json', 'x-changenow-api-key': CN_API_KEY }),

  async getRate({ fromCcy, toCcy, amount, type }) {
    const flow = type === 'fixed' ? 'fixed-rate' : 'standard';
    const [estRes, rangeRes] = await Promise.allSettled([
      fetch(`${CN_BASE}/exchange/estimated-amount?fromCurrency=${fromCcy}&toCurrency=${toCcy}&fromAmount=${amount}&flow=${flow}&type=direct`, { headers: cn.headers() }),
      fetch(`${CN_BASE}/exchange/range?fromCurrency=${fromCcy}&toCurrency=${toCcy}&flow=${flow}`, { headers: cn.headers() }),
    ]);

    if (estRes.status !== 'fulfilled' || !estRes.value.ok) {
      const status = estRes.status === 'fulfilled' ? estRes.value.status : 'network';
      throw new Error(`CN rate fetch failed (${status})`);
    }

    const est = await estRes.value.json();
    if (est.error) throw new Error(est.message || est.error);

    let min = null, max = null;
    if (rangeRes.status === 'fulfilled' && rangeRes.value.ok) {
      const range = await rangeRes.value.json();
      min = range.minAmount ?? null;
      max = range.maxAmount ?? null;
    }

    return {
      code: 0,
      provider: 'changenow',
      data: {
        from: { amount: parseFloat(amount), min, max, currency: fromCcy },
        to:   { amount: parseFloat(est.toAmount), currency: toCcy },
        rate: parseFloat(est.toAmount) / parseFloat(amount),
        rateType: type || 'float',
      },
    };
  },

  async createOrder(req, params) {
    const { fromCcy, toCcy, amount, toAddress, refundAddress, type, userAgent, language, userId, email, refSource, toAmount } = params;
    const flow = type === 'fixed' ? 'fixed-rate' : 'standard';

    const body = {
      fromCurrency: fromCcy.toLowerCase(),
      toCurrency: toCcy.toLowerCase(),
      fromAmount: parseFloat(amount),
      address: toAddress,
      flow,
      type: 'direct',
    };
    if (refundAddress) body.refundAddress = refundAddress;

    console.log(`[router:cn:createOrder] ${fromCcy}->${toCcy} amount=${amount}`);
    const res = await fetch(`${CN_BASE}/exchange`, {
      method: 'POST',
      headers: cn.headers(),
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || data.error || `CN HTTP ${res.status}`);

    console.log(`[router:cn:createOrder] Success: ${data.id}`);

    // Save to DB (non-blocking)
    const saveRecord = async () => {
      const base44 = createClientFromRequest(req);
      const ip_address = getClientIP(req);
      const geo = await getGeoData(ip_address);
      const record = {
        order_id: data.id,
        token: data.id,
        user_id: userId || null,
        from_currency: fromCcy,
        to_currency: toCcy,
        from_amount: parseFloat(amount),
        to_amount: parseFloat(toAmount || data.toAmount || 0),
        rate_type: type || 'float',
        deposit_address: data.payinAddress || null,
        recipient_address: toAddress,
        status: 'NEW',
        expires_at: data.validUntil || null,
        ip_address,
        country: geo.country || null,
        region: geo.region || null,
        city: geo.city || null,
        user_agent: userAgent || null,
        language: language || null,
        ref_source: refSource || 'direct',
        order_volume_usd: 0,
        profit_estimate: 0,
      };
      if (email) record.email = email;
      await base44.asServiceRole.entities.SwapOrder.create(record);
      console.log(`[router:cn:createOrder] Saved to DB: ${data.id}`);
    };
    saveRecord().catch(err => console.error('[router:cn:createOrder] DB save failed:', err.message));

    return {
      provider: 'changenow',
      id: data.id,
      token: data.id,
      payinAddress: data.payinAddress,
      expectedAmount: parseFloat(amount),
      receiveAmount: data.toAmount,
      expiresAt: data.validUntil || null,
      status: 'NEW',
    };
  },
};

// ── FixedFloat provider ───────────────────────────────────────────────────────
const ff = {
  sign: (body) => createHmac('sha256', FF_API_SECRET).update(body).digest('hex'),
  headers: (body) => ({
    'Content-Type': 'application/json; charset=UTF-8',
    'X-API-KEY': FF_API_KEY,
    'X-API-SIGN': ff.sign(body),
  }),

  async getRate({ fromCcy, toCcy, amount, type }) {
    const body = JSON.stringify({ fromCcy, toCcy, amount: parseFloat(amount), direction: 'from', type: type || 'float', refcode: 'd8a7z5wb' });
    const res = await fetch(`${FF_BASE}/price`, { method: 'POST', headers: ff.headers(body), body });
    const data = await res.json();
    if (data?.code !== 0) throw new Error(data?.msg || 'FF rate error');
    return { code: 0, provider: 'fixedfloat', data: data.data };
  },

  async createOrder(req, params) {
    const { fromCcy, toCcy, amount, toAddress, refundAddress, type, userAgent, language, userId, email, refSource, toAmount } = params;
    const rateType = type || 'float';
    const afftax   = rateType === 'fixed' ? 1.0 : 0.5;
    const orderParams = { fromCcy, toCcy, amount: parseFloat(amount), direction: 'from', type: rateType, toAddress, refcode: 'd8a7z5wb', afftax };
    if (refundAddress) orderParams.refundAddress = refundAddress;

    const body = JSON.stringify(orderParams);
    console.log(`[router:ff:createOrder] ${fromCcy}->${toCcy} amount=${amount}`);
    const res = await fetch(`${FF_BASE}/create`, { method: 'POST', headers: ff.headers(body), body });
    const data = await res.json();
    if (data?.code !== 0 || !data?.data) throw new Error(data?.msg || 'FF order creation failed');

    const d = data.data;
    console.log(`[router:ff:createOrder] Success: ${d.id}`);

    const saveRecord = async () => {
      const base44 = createClientFromRequest(req);
      const ip_address = getClientIP(req);
      const geo = await getGeoData(ip_address);
      const volumeUsd = parseFloat(d.from?.usd || 0);
      const record = {
        order_id: d.id, token: d.token, user_id: userId || null,
        from_currency: fromCcy, to_currency: toCcy,
        from_amount: parseFloat(amount), to_amount: parseFloat(toAmount || d.to?.amount || 0),
        rate_type: rateType, deposit_address: d.from?.address || null,
        recipient_address: toAddress, status: 'NEW',
        expires_at: d.time?.expiration ? new Date(d.time.expiration * 1000).toISOString() : null,
        ip_address, country: geo.country || null, region: geo.region || null, city: geo.city || null,
        user_agent: userAgent || null, language: language || null,
        ref_source: refSource || 'direct', order_volume_usd: volumeUsd, profit_estimate: volumeUsd * (afftax / 100),
      };
      if (email) record.email = email;
      await base44.asServiceRole.entities.SwapOrder.create(record);
      console.log(`[router:ff:createOrder] Saved to DB: ${d.id}`);
    };
    saveRecord().catch(err => console.error('[router:ff:createOrder] DB save failed:', err.message));

    return {
      provider: 'fixedfloat',
      id: d.id, token: d.token,
      payinAddress: d.from?.address,
      expectedAmount: parseFloat(amount),
      receiveAmount: d.to?.amount,
      expiresAt: d.time?.expiration ? new Date(d.time.expiration * 1000).toISOString() : null,
      status: 'NEW',
    };
  },
};

// ── Provider selector ─────────────────────────────────────────────────────────
function getProvider() {
  if (ACTIVE_PROVIDER === 'fixedfloat') return ff;
  return cn; // default: changenow
}

// ── Request handler ───────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  try {
    const { action, params } = await req.json();
    const provider = getProvider();
    console.log(`[providerRouter] action=${action} provider=${ACTIVE_PROVIDER}`);

    if (action === 'getRate') {
      const result = await provider.getRate(params);
      return Response.json(result);
    }

    if (action === 'createOrder') {
      const result = await provider.createOrder(req, params);
      return Response.json(result);
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('[providerRouter] Error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});