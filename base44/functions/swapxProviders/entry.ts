/**
 * SwapX Provider Abstraction Layer
 *
 * Isolated, modular provider integrations. Each provider is encapsulated
 * with its own auth, request, and response normalization logic.
 * The frontend NEVER calls providers directly — all calls go through here.
 *
 * Providers: fixedfloat | changenow | transfi | quidax
 *
 * Actions:
 *   getRate          — get exchange rate for a pair
 *   createSwapOrder  — create a crypto-to-crypto swap
 *   getOrderStatus   — fetch live status from provider
 *   getSupportedPairs — list supported currencies/pairs
 */

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// ── Environment ───────────────────────────────────────────────────────────────
const SANDBOX = Deno.env.get('SWAPX_SANDBOX') === 'true';

const FF_API_KEY    = (Deno.env.get('FIXEDFLOAT_API_KEY')    || '').trim();
const FF_API_SECRET = (Deno.env.get('FIXEDFLOAT_API_SECRET') || '').trim();
const FF_BASE_URL   = 'https://ff.io/api/v2';

const CN_API_KEY    = (Deno.env.get('CHANGENOW_API_KEY') || '').trim();
const CN_BASE_URL   = 'https://api.changenow.io/v2';

const QUIDAX_API_KEY = (Deno.env.get('QUIDAX_API_KEY') || '').trim();
const QUIDAX_BASE    = 'https://app.quidax.io/api/v1';

const TRANSFI_API_KEY  = (Deno.env.get('TRANSFI_API_KEY')  || '').trim();
const TRANSFI_SECRET   = (Deno.env.get('TRANSFI_SECRET')   || '').trim();
const TRANSFI_MID      = (Deno.env.get('TRANSFI_MID')      || '').trim();
const TRANSFI_BASE_URL = (Deno.env.get('TRANSFI_BASE_URL') || 'https://sandbox-api.transfi.com/v3').trim();
const TRANSFI_WIDGET   = (Deno.env.get('TRANSFI_WIDGET_URL') || 'https://sandbox-buy.transfi.com').trim();

// ── Shared Helpers ────────────────────────────────────────────────────────────
async function safeJson(res) {
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: { raw: text } }; }
}

// ────────────────────────────────────────────────────────────────────────────
// PROVIDER: FixedFloat
// ────────────────────────────────────────────────────────────────────────────
const FF = {
  async sign(bodyStr) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(FF_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign('HMAC', key, enc.encode(bodyStr));
    return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
  },

  async request(endpoint, bodyObj) {
    const bodyStr = JSON.stringify(bodyObj);
    const signature = await FF.sign(bodyStr);
    const res = await fetch(`${FF_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'x-api-key': FF_API_KEY, 'x-api-sign': signature },
      body: bodyStr,
    });
    return safeJson(res);
  },

  async getRate({ fromCcy, toCcy, amount, type = 'float' }) {
    const { data } = await FF.request('/price', { fromCcy, toCcy, amount: parseFloat(amount), direction: 'from', type });
    if (data?.code !== 0) throw new Error(data?.msg || 'FixedFloat rate error');
    return {
      provider: 'fixedfloat',
      fromCcy, toCcy, amount: parseFloat(amount),
      toAmount:   data.data?.to?.amount,
      rate:       data.data?.to?.rate,
      min:        data.data?.from?.min,
      max:        data.data?.from?.max,
      type,
      raw: data.data,
    };
  },

  async createOrder({ fromCcy, toCcy, amount, toAddress, type = 'float', refcode, email }) {
    const { data } = await FF.request('/create', {
      fromCcy, toCcy, amount: parseFloat(amount),
      direction: 'from', type, toAddress,
      refcode: refcode || 'd8a7z5wb', afftax: 0.5,
      ...(email && { email }),
    });
    if (data?.code !== 0 || !data?.data) throw new Error(data?.msg || 'FixedFloat order creation failed');
    const d = data.data;
    return {
      provider:          'fixedfloat',
      provider_order_id: d.id,
      provider_token:    d.token,
      deposit_address:   d.from?.address,
      from_amount:       parseFloat(amount),
      to_amount:         parseFloat(d.to?.amount || 0),
      volume_usd:        parseFloat(d.from?.usd || 0),
      profit_usd:        parseFloat(d.from?.usd || 0) * 0.005,
      expires_at:        d.time?.expiration ? new Date(d.time.expiration * 1000).toISOString() : null,
      status:            'AWAITING_DEPOSIT',
      raw:               d,
    };
  },

  async getOrderStatus({ provider_order_id, provider_token }) {
    const { data } = await FF.request('/order', { id: provider_order_id, token: provider_token });
    if (data?.code !== 0) throw new Error(data?.msg || 'FixedFloat status error');
    return { raw_status: data.data?.status, raw: data.data };
  },

  async getCurrencies() {
    const { data } = await FF.request('/ccies', {});
    return data?.data || [];
  },
};

// ────────────────────────────────────────────────────────────────────────────
// PROVIDER: ChangeNOW
// ────────────────────────────────────────────────────────────────────────────
const CN = {
  async get(path) {
    const res = await fetch(`${CN_BASE_URL}${path}`, {
      headers: { 'x-changenow-api-key': CN_API_KEY },
    });
    return safeJson(res);
  },

  async post(path, bodyObj) {
    const res = await fetch(`${CN_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-changenow-api-key': CN_API_KEY },
      body: JSON.stringify(bodyObj),
    });
    return safeJson(res);
  },

  async getRate({ fromCcy, toCcy, amount, type = 'standard' }) {
    const flow = type === 'fixed' ? 'fixed-rate' : 'standard';
    const { data, status } = await CN.get(`/exchange/estimated-amount?fromCurrency=${fromCcy.toLowerCase()}&toCurrency=${toCcy.toLowerCase()}&fromAmount=${amount}&flow=${flow}`);
    if (status !== 200) throw new Error(data?.message || 'ChangeNOW rate error');
    return {
      provider: 'changenow',
      fromCcy, toCcy,
      amount: parseFloat(amount),
      toAmount: data.toAmount,
      rate: data.toAmount / parseFloat(amount),
      min: null, max: null, type,
      raw: data,
    };
  },

  async createOrder({ fromCcy, toCcy, amount, toAddress, refundAddress, type = 'standard', email }) {
    const flow = type === 'fixed' ? 'fixed-rate' : 'standard';
    const { data, status } = await CN.post('/exchange', {
      fromCurrency:    fromCcy.toLowerCase(),
      toCurrency:      toCcy.toLowerCase(),
      fromAmount:      parseFloat(amount),
      toAmount:        '',
      address:         toAddress,
      flow,
      type:            'direct',
      ...(refundAddress && { refundAddress }),
      ...(email && { contactEmail: email }),
    });
    if (status !== 200 && status !== 201) throw new Error(data?.message || 'ChangeNOW order creation failed');
    return {
      provider:          'changenow',
      provider_order_id: data.id,
      provider_token:    null,
      deposit_address:   data.payinAddress,
      deposit_memo:      data.payinExtraId || null,
      from_amount:       parseFloat(amount),
      to_amount:         parseFloat(data.toAmount || 0),
      volume_usd:        null,
      profit_usd:        null,
      expires_at:        data.validUntil || null,
      status:            'AWAITING_DEPOSIT',
      raw:               data,
    };
  },

  async getOrderStatus({ provider_order_id }) {
    const { data, status } = await CN.get(`/exchanges/${provider_order_id}`);
    if (status !== 200) throw new Error(data?.message || 'ChangeNOW status error');
    return { raw_status: data.status, raw: data };
  },

  async getCurrencies() {
    const { data } = await CN.get('/currencies?active=true&flow=standard');
    return Array.isArray(data) ? data : [];
  },
};

// ────────────────────────────────────────────────────────────────────────────
// PROVIDER: Quidax
// ────────────────────────────────────────────────────────────────────────────
const QDX = {
  async get(path, { auth = true } = {}) {
    const headers = auth
      ? { 'Authorization': `Bearer ${QUIDAX_API_KEY}`, 'Accept': 'application/json' }
      : { 'Accept': 'application/json' };
    const res = await fetch(`${QUIDAX_BASE}${path}`, { headers });
    return safeJson(res);
  },

  async post(path, bodyObj) {
    const res = await fetch(`${QUIDAX_BASE}${path}`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${QUIDAX_API_KEY}`, 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(bodyObj),
    });
    return safeJson(res);
  },

  async getTicker(pair) {
    const { data, status } = await QDX.get(`/markets/tickers/${pair}`, { auth: false });
    if (status !== 200 || data?.raw) throw new Error(`Quidax ticker failed for ${pair}`);
    return data?.data?.ticker || data?.ticker || data?.data || data;
  },

  async getDepositAddress(coin) {
    const endpoints = [
      `/users/me/wallets/${coin}/deposit_addresses`,
      `/users/me/wallets/${coin}`,
      `/users/me/deposit_addresses?currency=${coin}`,
    ];
    for (const ep of endpoints) {
      try {
        const { data, status } = await QDX.get(ep);
        if (status !== 200) continue;
        const addr = data?.data?.[0]?.address || data?.data?.address || data?.data?.deposit_address || data?.address || null;
        const memo = data?.data?.[0]?.memo || data?.data?.memo || data?.data?.deposit_memo || data?.memo || null;
        if (addr) return { depositAddress: addr, depositMemo: memo };
      } catch (_) {}
    }
    throw new Error(`Deposit address not available for ${coin}`);
  },
};

// ────────────────────────────────────────────────────────────────────────────
// PROVIDER: TransFi
// ────────────────────────────────────────────────────────────────────────────
const TF = {
  import_createHmac: null,

  authHeader() {
    return 'Basic ' + btoa(`${TRANSFI_API_KEY}:${TRANSFI_SECRET}`);
  },

  buildWidgetUrl(params) {
    const { createHmac } = require('node:crypto');
    const ordered = { apiKey: TRANSFI_API_KEY, ...params };
    const qs = Object.entries(ordered)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    const sig = createHmac('sha256', TRANSFI_SECRET).update(qs).digest('base64');
    return `${TRANSFI_WIDGET}/?${qs}&signature=${encodeURIComponent(sig)}`;
  },

  async getOrderStatus(transfiOrderId) {
    const res = await fetch(`${TRANSFI_BASE_URL}/orders/${transfiOrderId}`, {
      headers: { 'Authorization': TF.authHeader(), 'mid': TRANSFI_MID, 'Content-Type': 'application/json' },
    });
    return safeJson(res);
  },
};

// ── Unified Rate Router ───────────────────────────────────────────────────────
async function getRate(provider, params) {
  switch (provider) {
    case 'fixedfloat': return FF.getRate(params);
    case 'changenow':  return CN.getRate(params);
    default: throw new Error(`Unsupported provider for getRate: ${provider}`);
  }
}

async function createSwapOrder(provider, params) {
  switch (provider) {
    case 'fixedfloat': return FF.createOrder(params);
    case 'changenow':  return CN.createOrder(params);
    default: throw new Error(`Unsupported provider for createSwapOrder: ${provider}`);
  }
}

async function getProviderOrderStatus(provider, params) {
  switch (provider) {
    case 'fixedfloat': return FF.getOrderStatus(params);
    case 'changenow':  return CN.getOrderStatus(params);
    default: throw new Error(`Unsupported provider for getOrderStatus: ${provider}`);
  }
}

// ── IP Helper ─────────────────────────────────────────────────────────────────
function getClientIP(req) {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || req.headers.get('x-real-ip') || 'unknown';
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

// ── Main Handler ──────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });

  const base44 = createClientFromRequest(req);
  let body = {};
  try { body = await req.json(); } catch (_) {}

  const { action, provider } = body;

  // ── GET RATE ──────────────────────────────────────────────────────────────
  if (action === 'getRate') {
    if (!provider) return Response.json({ error: 'provider required' }, { status: 400 });
    try {
      const result = await getRate(provider, body.params || {});
      return Response.json(result);
    } catch (err) {
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── CREATE SWAP ORDER ─────────────────────────────────────────────────────
  if (action === 'createSwapOrder') {
    if (!provider) return Response.json({ error: 'provider required' }, { status: 400 });
    const user = await base44.auth.me().catch(() => null);

    try {
      const orderResult = await createSwapOrder(provider, body.params || {});

      // Persist to InternalOrder
      const ip_address = getClientIP(req);
      const geo = await getGeoData(ip_address);

      const saved = await base44.asServiceRole.entities.InternalOrder.create({
        provider,
        order_type:        'swap',
        provider_order_id: orderResult.provider_order_id,
        provider_token:    orderResult.provider_token,
        user_email:        user?.email || 'guest',
        from_currency:     (body.params?.fromCcy || '').toUpperCase(),
        to_currency:       (body.params?.toCcy   || '').toUpperCase(),
        from_amount:       orderResult.from_amount,
        to_amount:         orderResult.to_amount,
        deposit_address:   orderResult.deposit_address,
        deposit_memo:      orderResult.deposit_memo || null,
        recipient_address: body.params?.toAddress || null,
        status:            'AWAITING_DEPOSIT',
        status_history:    JSON.stringify([{ status: 'AWAITING_DEPOSIT', timestamp: new Date().toISOString() }]),
        volume_usd:        orderResult.volume_usd || null,
        profit_usd:        orderResult.profit_usd || null,
        ip_address,
        country:           geo.country || null,
        ref_source:        body.params?.refSource || 'direct',
        raw_provider_response: JSON.stringify(orderResult.raw),
        retry_count:       0,
        last_synced:       new Date().toISOString(),
        expires_at:        orderResult.expires_at || null,
        sandbox:           SANDBOX,
      });

      return Response.json({ ...orderResult, internalOrderId: saved.id, raw: undefined });
    } catch (err) {
      try {
        await base44.asServiceRole.entities.ErrorLog.create({
          level: 'error', source: 'swapxProviders', action: 'createSwapOrder',
          message: err.message, context: JSON.stringify({ provider }),
        });
      } catch (_) {}
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── GET ORDER STATUS ──────────────────────────────────────────────────────
  if (action === 'getOrderStatus') {
    if (!provider) return Response.json({ error: 'provider required' }, { status: 400 });
    try {
      const result = await getProviderOrderStatus(provider, body.params || {});
      return Response.json(result);
    } catch (err) {
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── GET QUIDAX TICKER ─────────────────────────────────────────────────────
  if (action === 'getQuidaxTicker') {
    const { pair } = body;
    if (!pair) return Response.json({ error: 'pair required' }, { status: 400 });
    try {
      const ticker = await QDX.getTicker(pair);
      return Response.json({ ticker });
    } catch (err) {
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── GET QUIDAX DEPOSIT ADDRESS ────────────────────────────────────────────
  if (action === 'getQuidaxDepositAddress') {
    const { currency } = body;
    if (!currency) return Response.json({ error: 'currency required' }, { status: 400 });
    try {
      const result = await QDX.getDepositAddress(currency.toLowerCase());
      return Response.json(result);
    } catch (err) {
      return Response.json({ error: err.message }, { status: 404 });
    }
  }

  // ── GET TRANSFI WIDGET URL ────────────────────────────────────────────────
  if (action === 'getTransfiWidgetUrl') {
    const { createHmac } = await import('node:crypto');
    const params = body.params || {};
    const ordered = { apiKey: TRANSFI_API_KEY, ...params };
    const qs = Object.entries(ordered)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    const sig = createHmac('sha256', TRANSFI_SECRET).update(qs).digest('base64');
    const url = `${TRANSFI_WIDGET}/?${qs}&signature=${encodeURIComponent(sig)}`;
    return Response.json({ url });
  }

  // ── GET SUPPORTED CURRENCIES ──────────────────────────────────────────────
  if (action === 'getSupportedPairs') {
    try {
      if (provider === 'fixedfloat') {
        const currencies = await FF.getCurrencies();
        return Response.json({ currencies });
      }
      if (provider === 'changenow') {
        const currencies = await CN.getCurrencies();
        return Response.json({ currencies });
      }
      return Response.json({ error: 'provider not supported for this action' }, { status: 400 });
    } catch (err) {
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── HEALTH / SANDBOX STATUS ───────────────────────────────────────────────
  if (action === 'health') {
    return Response.json({
      status:    'ok',
      sandbox:   SANDBOX,
      providers: ['fixedfloat', 'changenow', 'quidax', 'transfi'],
      timestamp: new Date().toISOString(),
    });
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});