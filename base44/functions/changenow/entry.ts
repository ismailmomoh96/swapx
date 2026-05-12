// changenow — Isolated ChangeNOW provider module
// Handles: getRate, createSwap, getStatus, getPairs
// Never modifies FixedFloat logic. Fully standalone.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const CN_API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const CN_BASE = "https://api.changenow.io/v2";

function cnHeaders() {
  return {
    'Content-Type': 'application/json',
    'x-changenow-api-key': CN_API_KEY,
  };
}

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
    const data = await res.json();
    return { country: data.country_name || null, region: data.region || null, city: data.city || null };
  } catch { return {}; }
}

// ── Normalize ChangeNOW response into unified provider format ─────────────────
function normalizeOrder(cnData, fromCcy, toCcy, toAddress) {
  return {
    provider: 'changenow',
    orderId: cnData.id,
    token: cnData.id, // CN uses id as the tracking token
    depositAddress: cnData.payinAddress,
    expectedAmount: cnData.fromAmount,
    receiveAmount: cnData.toAmount,
    expiresAt: cnData.validUntil || null,
    status: 'NEW',
    fromCurrency: fromCcy,
    toCurrency: toCcy,
    recipientAddress: toAddress,
  };
}

function normalizeStatus(cnData) {
  const statusMap = {
    'waiting':    'NEW',
    'confirming': 'PENDING',
    'exchanging': 'EXCHANGE',
    'sending':    'WITHDRAW',
    'finished':   'DONE',
    'failed':     'EMERGENCY',
    'refunded':   'EMERGENCY',
    'expired':    'EXPIRED',
    'verifying':  'PENDING',
    'new':        'NEW',
  };
  return {
    provider: 'changenow',
    orderId: cnData.id,
    status: statusMap[cnData.status] || 'NEW',
    fromTxHash: cnData.payinHash || null,
    toTxHash: cnData.payoutHash || null,
    fromAmount: cnData.fromAmount,
    toAmount: cnData.toAmount,
    depositAddress: cnData.payinAddress,
    recipientAddress: cnData.payoutAddress,
  };
}

// ── Action handlers ───────────────────────────────────────────────────────────

async function getRate({ fromCcy, toCcy, amount, type }) {
  const flow = type === 'fixed' ? 'fixed-rate' : 'standard';
  const url = `${CN_BASE}/exchange/estimated-amount?fromCurrency=${fromCcy}&toCurrency=${toCcy}&fromAmount=${amount}&flow=${flow}&type=direct`;
  console.log(`[cn:getRate] ${fromCcy}->${toCcy} amount=${amount} flow=${flow}`);
  const res = await fetch(url, { headers: cnHeaders() });
  if (!res.ok) {
    const body = await res.text();
    console.error(`[cn:getRate] HTTP ${res.status}: ${body.slice(0, 200)}`);
    return { error: `Rate unavailable (${res.status})`, code: -1 };
  }
  const data = await res.json();
  if (data.error) {
    console.warn(`[cn:getRate] API error: ${data.error}`);
    return { error: data.message || data.error, code: -1 };
  }

  // Fetch min/max for this pair
  let min = null, max = null;
  try {
    const rangeUrl = `${CN_BASE}/exchange/range?fromCurrency=${fromCcy}&toCurrency=${toCcy}&flow=${flow}`;
    const rangeRes = await fetch(rangeUrl, { headers: cnHeaders() });
    if (rangeRes.ok) {
      const range = await rangeRes.json();
      min = range.minAmount;
      max = range.maxAmount;
    }
  } catch (e) {
    console.warn('[cn:getRate] range fetch failed:', e.message);
  }

  return {
    code: 0,
    provider: 'changenow',
    data: {
      from: { amount: parseFloat(amount), min, max, currency: fromCcy },
      to:   { amount: parseFloat(data.toAmount), currency: toCcy },
      rate: parseFloat(data.toAmount) / parseFloat(amount),
      rateType: type || 'float',
    },
  };
}

async function getPairs() {
  console.log('[cn:getPairs] Fetching available pairs');
  const res = await fetch(`${CN_BASE}/exchange/currencies?active=true&flow=standard`, { headers: cnHeaders() });
  if (!res.ok) {
    console.error(`[cn:getPairs] HTTP ${res.status}`);
    return { error: 'Pairs unavailable', code: -1 };
  }
  const data = await res.json();
  return { code: 0, provider: 'changenow', data };
}

async function createSwap(req, params) {
  const { fromCcy, toCcy, amount, toAddress, refundAddress, type, userAgent, language, userId, email, refSource, fromAmount, toAmount } = params;
  const flow = type === 'fixed' ? 'fixed-rate' : 'standard';

  console.log(`[cn:createSwap] ${fromCcy}->${toCcy} amount=${amount} flow=${flow} addr=${toAddress?.slice(0, 10)}...`);

  const body = {
    fromCurrency: fromCcy.toLowerCase(),
    toCurrency: toCcy.toLowerCase(),
    fromAmount: parseFloat(amount),
    address: toAddress,
    flow,
    type: 'direct',
  };
  if (refundAddress) body.refundAddress = refundAddress;

  const res = await fetch(`${CN_BASE}/exchange`, {
    method: 'POST',
    headers: cnHeaders(),
    body: JSON.stringify(body),
  });

  const data = await res.json();

  if (!res.ok || data.error) {
    const msg = data.message || data.error || `HTTP ${res.status}`;
    console.error(`[cn:createSwap] Failed: ${msg}`);
    return { error: msg };
  }

  console.log(`[cn:createSwap] Created order: ${data.id}`);

  const normalized = normalizeOrder(data, fromCcy, toCcy, toAddress);

  // Save to DB in background
  const saveRecord = async () => {
    const base44 = createClientFromRequest(req);
    const ip_address = getClientIP(req);
    const geo = await getGeoData(ip_address);
    const fAmt = parseFloat(fromAmount || amount);
    const tAmt = parseFloat(toAmount || data.toAmount || 0);
    const orderRecord = {
      order_id: data.id,
      token: data.id,
      user_id: userId || null,
      from_currency: fromCcy,
      to_currency: toCcy,
      from_amount: fAmt,
      to_amount: tAmt,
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
    if (email) orderRecord.email = email;
    await base44.asServiceRole.entities.SwapOrder.create(orderRecord);
    console.log(`[cn:createSwap] Order saved to DB: ${data.id}`);
  };
  saveRecord().catch(err => console.error('[cn:createSwap] DB save failed:', err.message));

  return { code: 0, provider: 'changenow', data: normalized };
}

async function getStatus({ id }) {
  console.log(`[cn:getStatus] Fetching status for order: ${id}`);
  const res = await fetch(`${CN_BASE}/exchange/by-id?id=${id}`, { headers: cnHeaders() });
  if (!res.ok) {
    const body = await res.text();
    console.error(`[cn:getStatus] HTTP ${res.status}: ${body.slice(0, 200)}`);
    return { error: `Status unavailable (${res.status})`, code: -1 };
  }
  const data = await res.json();
  if (data.error) {
    console.warn(`[cn:getStatus] API error: ${data.error}`);
    return { error: data.message || data.error, code: -1 };
  }
  return { code: 0, provider: 'changenow', data: normalizeStatus(data) };
}

// ── Request handler ───────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  try {
    const { action, params } = await req.json();
    console.log(`[changenow] action=${action}`);

    if (action === 'getRate')    return Response.json(await getRate(params));
    if (action === 'getPairs')   return Response.json(await getPairs());
    if (action === 'createSwap') return Response.json(await createSwap(req, params));
    if (action === 'getStatus')  return Response.json(await getStatus(params));

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('[changenow] Unexpected error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});