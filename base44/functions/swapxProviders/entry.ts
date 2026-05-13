/**
 * SwapX Provider Abstraction Layer
 * Providers: fixedfloat | changenow | transfi | quidax
 *
 * Actions:
 *   getRate                — rate quote (fixedfloat, changenow)
 *   createSwapOrder        — crypto-to-crypto (fixedfloat, changenow)
 *   createTransfiBuyOrder  — fiat-to-crypto via TransFi widget
 *   createQuidaxBuyOrder   — NGN/GHS to crypto via Quidax
 *   createQuidaxSellOrder  — crypto to NGN/GHS via Quidax
 *   getOrderStatus         — live status from provider
 *   getQuidaxTicker        — market ticker
 *   getQuidaxDepositAddress— deposit address for sell orders
 *   getSupportedPairs      — currencies list
 *   health                 — provider health check
 */

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

// ── Environment ───────────────────────────────────────────────────────────────
const SANDBOX = Deno.env.get('SWAPX_SANDBOX') === 'true';

const FF_API_KEY    = (Deno.env.get('FIXEDFLOAT_API_KEY')    || '').trim();
const FF_API_SECRET = (Deno.env.get('FIXEDFLOAT_API_SECRET') || '').trim();
const FF_BASE_URL   = 'https://ff.io/api/v2';

const CN_API_KEY  = (Deno.env.get('CHANGENOW_API_KEY') || '').trim();
const CN_BASE_URL = 'https://api.changenow.io/v2';

const QUIDAX_API_KEY = (Deno.env.get('QUIDAX_API_KEY') || '').trim();
const QUIDAX_BASE    = 'https://app.quidax.io/api/v1';

const TRANSFI_API_KEY  = (Deno.env.get('TRANSFI_API_KEY')  || '').trim();
const TRANSFI_SECRET   = (Deno.env.get('TRANSFI_SECRET')   || '').trim();
const TRANSFI_MID      = (Deno.env.get('TRANSFI_MID')      || '').trim();
const TRANSFI_BASE_URL = (Deno.env.get('TRANSFI_BASE_URL') || (SANDBOX ? 'https://sandbox-api.transfi.com/v3' : 'https://api.transfi.com/v3')).trim();
const TRANSFI_WIDGET   = (Deno.env.get('TRANSFI_WIDGET_URL') || (SANDBOX ? 'https://sandbox-buy.transfi.com' : 'https://buy.transfi.com')).trim();

// ── Shared Helpers ────────────────────────────────────────────────────────────
async function safeJson(res) {
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: { raw: text } }; }
}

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
    return { country: d.country_name || null };
  } catch { return {}; }
}

// ── Status Normalization ──────────────────────────────────────────────────────
const INTERNAL_STATUS = {
  // FixedFloat
  NEW: 'AWAITING_DEPOSIT', PENDING: 'AWAITING_DEPOSIT',
  EXCHANGE: 'EXCHANGING', WITHDRAW: 'SENDING',
  DONE: 'DONE', EXPIRED: 'EXPIRED', EMERGENCY: 'FAILED',
  // ChangeNOW
  waiting: 'AWAITING_DEPOSIT', confirming: 'RECEIVED',
  exchanging: 'EXCHANGING', sending: 'SENDING',
  finished: 'DONE', failed: 'FAILED', refunded: 'REFUNDED', verifying: 'RECEIVED',
  // TransFi
  COMPLETED: 'DONE', SUCCESS: 'DONE', INITIATED: 'EXCHANGING',
  PROCESSING: 'EXCHANGING', FAILED: 'FAILED', CANCELLED: 'FAILED',
  // Quidax
  pending: 'AWAITING_DEPOSIT', wait: 'AWAITING_DEPOSIT',
  processing: 'EXCHANGING', done: 'DONE', completed: 'DONE', cancelled: 'FAILED',
};

function normalizeStatus(raw) {
  if (!raw) return 'PENDING';
  return INTERNAL_STATUS[raw]
    || INTERNAL_STATUS[raw.toUpperCase()]
    || INTERNAL_STATUS[raw.toLowerCase()]
    || 'PENDING';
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
      provider: 'fixedfloat', fromCcy, toCcy, amount: parseFloat(amount),
      toAmount: data.data?.to?.amount, rate: data.data?.to?.rate,
      min: data.data?.from?.min, max: data.data?.from?.max, type, raw: data.data,
    };
  },

  async createOrder({ fromCcy, toCcy, amount, toAddress, type = 'float', email }) {
    const { data } = await FF.request('/create', {
      fromCcy, toCcy, amount: parseFloat(amount), direction: 'from', type, toAddress,
      refcode: 'd8a7z5wb', afftax: 0.5, ...(email && { email }),
    });
    if (data?.code !== 0 || !data?.data) throw new Error(data?.msg || 'FixedFloat order creation failed');
    const d = data.data;
    return {
      provider: 'fixedfloat', order_type: 'swap',
      provider_order_id: d.id, provider_token: d.token,
      deposit_address: d.from?.address,
      from_amount: parseFloat(amount), to_amount: parseFloat(d.to?.amount || 0),
      volume_usd: parseFloat(d.from?.usd || 0), profit_usd: parseFloat(d.from?.usd || 0) * 0.005,
      expires_at: d.time?.expiration ? new Date(d.time.expiration * 1000).toISOString() : null,
      status: 'AWAITING_DEPOSIT', raw: d,
    };
  },

  async getOrderStatus({ provider_order_id, provider_token }) {
    const { data } = await FF.request('/order', { id: provider_order_id, token: provider_token });
    if (data?.code !== 0) throw new Error(data?.msg || 'FixedFloat status error');
    return { raw_status: data.data?.status, normalized: normalizeStatus(data.data?.status), raw: data.data };
  },
};

// ────────────────────────────────────────────────────────────────────────────
// PROVIDER: ChangeNOW
// ────────────────────────────────────────────────────────────────────────────
const CN = {
  async get(path) {
    const res = await fetch(`${CN_BASE_URL}${path}`, { headers: { 'x-changenow-api-key': CN_API_KEY } });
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
      provider: 'changenow', fromCcy, toCcy, amount: parseFloat(amount),
      toAmount: data.toAmount, rate: data.toAmount / parseFloat(amount),
      min: null, max: null, type, raw: data,
    };
  },

  async createOrder({ fromCcy, toCcy, amount, toAddress, refundAddress, type = 'standard', email }) {
    const flow = type === 'fixed' ? 'fixed-rate' : 'standard';
    const { data, status } = await CN.post('/exchange', {
      fromCurrency: fromCcy.toLowerCase(), toCurrency: toCcy.toLowerCase(),
      fromAmount: parseFloat(amount), toAmount: '', address: toAddress, flow, type: 'direct',
      ...(refundAddress && { refundAddress }), ...(email && { contactEmail: email }),
    });
    if (status !== 200 && status !== 201) throw new Error(data?.message || 'ChangeNOW order creation failed');
    return {
      provider: 'changenow', order_type: 'swap',
      provider_order_id: data.id, provider_token: null,
      deposit_address: data.payinAddress, deposit_memo: data.payinExtraId || null,
      from_amount: parseFloat(amount), to_amount: parseFloat(data.toAmount || 0),
      expires_at: data.validUntil || null,
      status: 'AWAITING_DEPOSIT', raw: data,
    };
  },

  async getOrderStatus({ provider_order_id }) {
    const { data, status } = await CN.get(`/exchanges/${provider_order_id}`);
    if (status !== 200) throw new Error(data?.message || 'ChangeNOW status error');
    return { raw_status: data.status, normalized: normalizeStatus(data.status), raw: data };
  },

  async getCurrencies() {
    const { data } = await CN.get('/currencies?active=true&flow=standard');
    return Array.isArray(data) ? data : [];
  },
};

// ────────────────────────────────────────────────────────────────────────────
// PROVIDER: TransFi
// ────────────────────────────────────────────────────────────────────────────
const TF = {
  authHeader() {
    return 'Basic ' + btoa(`${TRANSFI_API_KEY}:${TRANSFI_SECRET}`);
  },

  buildWidgetUrl(params) {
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

  // Build buy (fiat→crypto) widget URL and create internal order record
  async createBuyOrder({ walletAddress, fiatAmount, fiatCurrency, cryptoCurrency, cryptoNetwork, paymentType, email }) {
    if (!walletAddress || !cryptoCurrency || !fiatAmount) throw new Error('walletAddress, cryptoCurrency, fiatAmount required');

    const params = {};
    params.cryptoTicker  = cryptoCurrency.toUpperCase();
    params.fiatTicker    = (fiatCurrency || 'USD').toUpperCase();
    params.fiatAmount    = String(fiatAmount);
    params.walletAddress = walletAddress;
    if (cryptoNetwork) params.cryptoNetwork = cryptoNetwork;
    if (paymentType === 'bank') params.paymentCode = `${(fiatCurrency || 'USD').toUpperCase()}_BANK_TRANSFER`;
    if (email) params.email = email;

    const paymentUrl = TF.buildWidgetUrl(params);

    return {
      provider: 'transfi', order_type: 'buy',
      provider_order_id: `tf_intent_${Date.now()}`,
      provider_token: null,
      payment_url: paymentUrl,
      from_currency: (fiatCurrency || 'USD').toUpperCase(),
      to_currency: cryptoCurrency.toUpperCase(),
      from_amount: parseFloat(fiatAmount),
      to_amount: 0,
      recipient_address: walletAddress,
      status: 'PENDING',
      raw: { paymentUrl, params },
    };
  },

  // Create sell order (crypto→fiat) via TransFi API
  async createSellOrder({ cryptoCurrency, cryptoAmount, fiatCurrency, payoutMethod, payoutDetails }) {
    if (!cryptoCurrency || !cryptoAmount) throw new Error('cryptoCurrency and cryptoAmount required');

    const res = await fetch(`${TRANSFI_BASE_URL}/orders/offramp`, {
      method: 'POST',
      headers: { 'Authorization': TF.authHeader(), 'mid': TRANSFI_MID, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cryptoCurrency: cryptoCurrency.toUpperCase(),
        cryptoAmount: parseFloat(cryptoAmount),
        fiatCurrency: (fiatCurrency || 'USD').toUpperCase(),
        payoutMethod: payoutMethod || 'BANK_TRANSFER',
        payoutDetails: payoutDetails || {},
      }),
    });
    const { status, data } = await safeJson(res);
    if (status !== 200 && status !== 201) throw new Error(data?.message || 'TransFi sell order failed');

    return {
      provider: 'transfi', order_type: 'sell',
      provider_order_id: data.orderId || data.id || `tf_sell_${Date.now()}`,
      provider_token: null,
      deposit_address: data.depositAddress || null,
      deposit_memo: data.depositMemo || null,
      from_currency: cryptoCurrency.toUpperCase(),
      to_currency: (fiatCurrency || 'USD').toUpperCase(),
      from_amount: parseFloat(cryptoAmount),
      to_amount: parseFloat(data.fiatAmount || 0),
      status: 'AWAITING_DEPOSIT',
      raw: data,
    };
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

  async createBuyOrder({ cryptoCurrency, fiatAmount, fiatCurrency = 'NGN', walletAddress, network }) {
    if (!cryptoCurrency || !fiatAmount || !walletAddress) throw new Error('cryptoCurrency, fiatAmount, walletAddress required');
    const pair = `${cryptoCurrency.toLowerCase()}${fiatCurrency.toLowerCase()}`;
    let rate = null;
    try {
      const t = await QDX.getTicker(pair);
      rate = parseFloat(t?.sell || t?.last) || null;
    } catch (_) {}

    const { status, data } = await QDX.post('/orders', {
      market: pair, side: 'buy', volume: String(fiatAmount), ord_type: 'market',
      ...(walletAddress && { withdrawal_address: walletAddress }),
      ...(network && { network }),
    });
    const qOrderId = data?.data?.id || data?.id || `qdx_buy_${Date.now()}`;
    const estimatedCrypto = rate ? (parseFloat(fiatAmount) / rate).toFixed(8) : null;

    return {
      provider: 'quidax', order_type: 'buy',
      provider_order_id: String(qOrderId), provider_token: null,
      from_currency: fiatCurrency.toUpperCase(), to_currency: cryptoCurrency.toUpperCase(),
      from_amount: parseFloat(fiatAmount), to_amount: estimatedCrypto ? parseFloat(estimatedCrypto) : 0,
      exchange_rate: rate,
      recipient_address: walletAddress,
      status: status === 200 || status === 201 ? normalizeStatus(data?.data?.state || 'pending') : 'PENDING',
      raw: data,
    };
  },

  async createSellOrder({ cryptoCurrency, cryptoAmount, fiatCurrency = 'NGN', bankName, bankCode, accountNumber, accountName }) {
    if (!cryptoCurrency || !cryptoAmount) throw new Error('cryptoCurrency and cryptoAmount required');
    const pair = `${cryptoCurrency.toLowerCase()}${fiatCurrency.toLowerCase()}`;
    let rate = null;
    let estimatedFiat = null;
    try {
      const t = await QDX.getTicker(pair);
      rate = parseFloat(t?.buy || t?.last) || null;
      if (rate) estimatedFiat = parseFloat(cryptoAmount) * rate;
    } catch (_) {}

    const depositInfo = await QDX.getDepositAddress(cryptoCurrency.toLowerCase()).catch(() => ({ depositAddress: null, depositMemo: null }));

    const { status, data } = await QDX.post('/orders', {
      market: pair, side: 'sell', volume: String(cryptoAmount), ord_type: 'market',
      ...(bankName && { bank_name: bankName }),
      ...(accountNumber && { account_number: accountNumber }),
      ...(accountName && { account_name: accountName }),
      ...(bankCode && { bank_code: bankCode }),
    });
    const qOrderId = data?.data?.id || data?.id || `qdx_sell_${Date.now()}`;

    return {
      provider: 'quidax', order_type: 'sell',
      provider_order_id: String(qOrderId), provider_token: null,
      from_currency: cryptoCurrency.toUpperCase(), to_currency: fiatCurrency.toUpperCase(),
      from_amount: parseFloat(cryptoAmount), to_amount: estimatedFiat || 0,
      exchange_rate: rate,
      deposit_address: depositInfo.depositAddress,
      deposit_memo: depositInfo.depositMemo,
      payout_bank_name: bankName || null,
      payout_account_number: accountNumber || null,
      payout_account_name: accountName || null,
      status: status === 200 || status === 201 ? normalizeStatus(data?.data?.state || 'pending') : 'AWAITING_DEPOSIT',
      raw: data,
    };
  },

  async getOrderStatus(quidaxOrderId) {
    const { data, status } = await QDX.get(`/orders/${quidaxOrderId}`);
    if (status !== 200) throw new Error('Quidax status fetch failed');
    const raw_status = data?.data?.state || data?.state;
    return { raw_status, normalized: normalizeStatus(raw_status), raw: data?.data };
  },
};

// ── Persist order to InternalOrder ────────────────────────────────────────────
async function persistOrder(base44, orderResult, { user_email, ip_address, country, ref_source } = {}) {
  const initialStatus = orderResult.status || 'PENDING';
  return base44.asServiceRole.entities.InternalOrder.create({
    provider:          orderResult.provider,
    order_type:        orderResult.order_type,
    provider_order_id: orderResult.provider_order_id,
    provider_token:    orderResult.provider_token || null,
    user_email:        user_email || 'guest',
    from_currency:     orderResult.from_currency,
    to_currency:       orderResult.to_currency,
    from_amount:       orderResult.from_amount || 0,
    to_amount:         orderResult.to_amount   || 0,
    exchange_rate:     orderResult.exchange_rate || null,
    deposit_address:   orderResult.deposit_address || null,
    deposit_memo:      orderResult.deposit_memo    || null,
    recipient_address: orderResult.recipient_address || null,
    payment_url:       orderResult.payment_url || null,
    payout_bank_name:       orderResult.payout_bank_name       || null,
    payout_account_number:  orderResult.payout_account_number  || null,
    payout_account_name:    orderResult.payout_account_name    || null,
    status:            initialStatus,
    status_history:    JSON.stringify([{ status: initialStatus, timestamp: new Date().toISOString() }]),
    volume_usd:        orderResult.volume_usd  || null,
    profit_usd:        orderResult.profit_usd  || null,
    ip_address:        ip_address || null,
    country:           country    || null,
    ref_source:        ref_source || 'direct',
    raw_provider_response: JSON.stringify(orderResult.raw),
    retry_count:   0,
    last_synced:   new Date().toISOString(),
    expires_at:    orderResult.expires_at || null,
    sandbox:       SANDBOX,
  });
}

// ── Main Handler ──────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });

  const base44 = createClientFromRequest(req);
  let body = {};
  try { body = await req.json(); } catch (_) {}

  const { action, provider } = body;

  // ── HEALTH ────────────────────────────────────────────────────────────────
  if (action === 'health') {
    return Response.json({
      status: 'ok', sandbox: SANDBOX,
      providers: ['fixedfloat', 'changenow', 'quidax', 'transfi'],
      timestamp: new Date().toISOString(),
    });
  }

  // ── GET RATE ──────────────────────────────────────────────────────────────
  if (action === 'getRate') {
    if (!provider) return Response.json({ error: 'provider required' }, { status: 400 });
    try {
      const result = provider === 'fixedfloat' ? await FF.getRate(body.params || {})
        : provider === 'changenow' ? await CN.getRate(body.params || {})
        : (() => { throw new Error(`getRate not supported for ${provider}`); })();
      return Response.json(result);
    } catch (err) { return Response.json({ error: err.message }, { status: 502 }); }
  }

  // ── CREATE SWAP ORDER (crypto→crypto) ─────────────────────────────────────
  if (action === 'createSwapOrder') {
    if (!provider) return Response.json({ error: 'provider required' }, { status: 400 });
    const user = await base44.auth.me().catch(() => null);
    const ip_address = getClientIP(req);
    try {
      const orderResult = provider === 'fixedfloat' ? await FF.createOrder(body.params || {})
        : provider === 'changenow' ? await CN.createOrder(body.params || {})
        : (() => { throw new Error(`createSwapOrder not supported for ${provider}`); })();
      const geo = await getGeoData(ip_address);
      const saved = await persistOrder(base44, orderResult, {
        user_email: user?.email, ip_address, country: geo.country,
        ref_source: body.params?.refSource,
      });
      return Response.json({ ...orderResult, internalOrderId: saved.id, raw: undefined });
    } catch (err) {
      await base44.asServiceRole.entities.ErrorLog.create({ level: 'error', source: 'swapxProviders', action: 'createSwapOrder', message: err.message, context: JSON.stringify({ provider }) }).catch(() => {});
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── CREATE TRANSFI BUY ORDER (fiat→crypto) ────────────────────────────────
  if (action === 'createTransfiBuyOrder') {
    const user = await base44.auth.me().catch(() => null);
    const ip_address = getClientIP(req);
    try {
      const orderResult = await TF.createBuyOrder({ ...(body.params || {}), email: body.params?.email || user?.email });
      const geo = await getGeoData(ip_address);
      const saved = await persistOrder(base44, orderResult, {
        user_email: user?.email, ip_address, country: geo.country,
        ref_source: body.params?.refSource,
      });
      return Response.json({ paymentUrl: orderResult.payment_url, internalOrderId: saved.id });
    } catch (err) {
      await base44.asServiceRole.entities.ErrorLog.create({ level: 'error', source: 'swapxProviders', action: 'createTransfiBuyOrder', message: err.message }).catch(() => {});
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── CREATE TRANSFI SELL ORDER (crypto→fiat) ───────────────────────────────
  if (action === 'createTransfiSellOrder') {
    const user = await base44.auth.me().catch(() => null);
    const ip_address = getClientIP(req);
    try {
      const orderResult = await TF.createSellOrder(body.params || {});
      const geo = await getGeoData(ip_address);
      const saved = await persistOrder(base44, orderResult, {
        user_email: user?.email, ip_address, country: geo.country,
      });
      return Response.json({ ...orderResult, internalOrderId: saved.id, raw: undefined });
    } catch (err) {
      await base44.asServiceRole.entities.ErrorLog.create({ level: 'error', source: 'swapxProviders', action: 'createTransfiSellOrder', message: err.message }).catch(() => {});
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── CREATE QUIDAX BUY ORDER ───────────────────────────────────────────────
  if (action === 'createQuidaxBuyOrder') {
    const user = await base44.auth.me().catch(() => null);
    const ip_address = getClientIP(req);
    try {
      const orderResult = await QDX.createBuyOrder(body.params || {});
      const saved = await persistOrder(base44, orderResult, { user_email: user?.email, ip_address });
      return Response.json({ ...orderResult, internalOrderId: saved.id, raw: undefined });
    } catch (err) {
      await base44.asServiceRole.entities.ErrorLog.create({ level: 'error', source: 'swapxProviders', action: 'createQuidaxBuyOrder', message: err.message }).catch(() => {});
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── CREATE QUIDAX SELL ORDER ──────────────────────────────────────────────
  if (action === 'createQuidaxSellOrder') {
    const user = await base44.auth.me().catch(() => null);
    const ip_address = getClientIP(req);
    try {
      const orderResult = await QDX.createSellOrder(body.params || {});
      const saved = await persistOrder(base44, orderResult, { user_email: user?.email, ip_address });
      return Response.json({ ...orderResult, internalOrderId: saved.id, raw: undefined });
    } catch (err) {
      await base44.asServiceRole.entities.ErrorLog.create({ level: 'error', source: 'swapxProviders', action: 'createQuidaxSellOrder', message: err.message }).catch(() => {});
      return Response.json({ error: err.message }, { status: 502 });
    }
  }

  // ── GET ORDER STATUS (direct provider fetch) ──────────────────────────────
  if (action === 'getOrderStatus') {
    if (!provider) return Response.json({ error: 'provider required' }, { status: 400 });
    try {
      const result = provider === 'fixedfloat' ? await FF.getOrderStatus(body.params || {})
        : provider === 'changenow' ? await CN.getOrderStatus(body.params || {})
        : provider === 'quidax' ? await QDX.getOrderStatus(body.params?.provider_order_id)
        : provider === 'transfi' ? await TF.getOrderStatus(body.params?.provider_order_id)
        : (() => { throw new Error(`getOrderStatus not supported for ${provider}`); })();
      return Response.json(result);
    } catch (err) { return Response.json({ error: err.message }, { status: 502 }); }
  }

  // ── GET QUIDAX TICKER ─────────────────────────────────────────────────────
  if (action === 'getQuidaxTicker') {
    const { pair } = body;
    if (!pair) return Response.json({ error: 'pair required' }, { status: 400 });
    try {
      const ticker = await QDX.getTicker(pair);
      return Response.json({ ticker });
    } catch (err) { return Response.json({ error: err.message }, { status: 502 }); }
  }

  // ── GET QUIDAX DEPOSIT ADDRESS ────────────────────────────────────────────
  if (action === 'getQuidaxDepositAddress') {
    const { currency } = body;
    if (!currency) return Response.json({ error: 'currency required' }, { status: 400 });
    try {
      const result = await QDX.getDepositAddress(currency.toLowerCase());
      return Response.json(result);
    } catch (err) { return Response.json({ error: err.message }, { status: 404 }); }
  }

  // ── GET SUPPORTED CURRENCIES ──────────────────────────────────────────────
  if (action === 'getSupportedPairs') {
    try {
      if (provider === 'fixedfloat') return Response.json({ currencies: await FF.getRate({ fromCcy: 'BTC', toCcy: 'ETH', amount: 0.01 }).then(() => []).catch(() => []) });
      if (provider === 'changenow') return Response.json({ currencies: await CN.getCurrencies() });
      return Response.json({ error: 'provider not supported' }, { status: 400 });
    } catch (err) { return Response.json({ error: err.message }, { status: 502 }); }
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});