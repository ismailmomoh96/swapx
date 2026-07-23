// TransFi Ramp — new official merchant account (SXOQT4_NA_NA / swapxpro)
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

// ── Credentials (always read fresh from env) ──────────────────────────────────
function getUsername()      { return (Deno.env.get('TRANSFI_USERNAME')       || '').trim(); }
function getPassword()      { return (Deno.env.get('TRANSFI_PASSWORD')       || '').trim(); }
function getMid()           { return (Deno.env.get('TRANSFI_MID')            || '').trim(); }
function getWebhookSecret() { return (Deno.env.get('TRANSFI_WEBHOOK_SECRET') || '').trim(); }

// Production endpoints only — no sandbox
const WIDGET_BASE  = 'https://buy.transfi.com';
const API_BASE     = 'https://api.transfi.com/v2';
const API_BASE_V1  = 'https://api.transfi.com/v1';
const API_BASE_V3  = 'https://api.transfi.com/v3';

const REDIRECT_URL = 'https://swapx.pro/order-status';
const WEBHOOK_URL  = 'https://swapx.pro/api/transfi-webhook';

// ── Auth ──────────────────────────────────────────────────────────────────────
function getApiKey()  { return (Deno.env.get('TRANSFI_API_KEY')  || '').trim(); }
function getApiSecret() { return (Deno.env.get('TRANSFI_SECRET')   || '').trim(); }

function apiHeaders() {
  const token = btoa(`${getUsername()}:${getPassword()}`);
  return {
    'Authorization': `Basic ${token}`,
    'MID':           getMid(),
    'Content-Type':  'application/json',
    'Accept':        'application/json',
  };
}

function v3Headers() {
  // v3 API may use API key + secret instead of username/password
  const token = btoa(`${getApiKey()}:${getApiSecret()}`);
  return {
    'Authorization': `Basic ${token}`,
    'MID':           getMid(),
    'Content-Type':  'application/json',
    'Accept':        'application/json',
  };
}

async function transfiGet(path, baseUrl = API_BASE, headers = null) {
  const res  = await fetch(`${baseUrl}${path}`, { headers: headers || apiHeaders() });
  const text = await res.text();
  console.log(`[TransFi] GET ${baseUrl}${path} → HTTP ${res.status}: ${text.substring(0, 300)}`);
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: { raw: text } }; }
}

// ── Widget URL builder ────────────────────────────────────────────────────────
// TransFi hosted widget: pass params as query string with HMAC-SHA256 signature
function buildWidgetUrl(params) {
  const mid      = getMid();
  const password = getPassword();

  // Build ordered param object
  const ordered = {
    mid,
    redirectUrl: REDIRECT_URL,
    webhookUrl:  WEBHOOK_URL,
    ...params,
  };

  // Remove empty values
  const entries = Object.entries(ordered).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const qs      = entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');

  // Sign with HMAC-SHA256 using password as key
  const signature = createHmac('sha256', password).update(qs).digest('hex');
  return `${WIDGET_BASE}?${qs}&signature=${encodeURIComponent(signature)}`;
}

// ── In-process cache ──────────────────────────────────────────────────────────
const _cache = {};
const CACHE_TTL = 10 * 60 * 1000; // 10 min

function cacheGet(key) {
  const e = _cache[key];
  if (!e) return null;
  if (Date.now() - e.ts > CACHE_TTL) { delete _cache[key]; return null; }
  return e.data;
}
function cacheSet(key, data) { _cache[key] = { data, ts: Date.now() }; }

// ── Status map ────────────────────────────────────────────────────────────────
const STATUS_MAP = {
  COMPLETED:  'DONE',
  SUCCESS:    'DONE',
  PENDING:    'PENDING',
  PROCESSING: 'EXCHANGE',
  INITIATED:  'EXCHANGE',
  FAILED:     'EXPIRED',
  CANCELLED:  'EXPIRED',
  EXPIRED:    'EXPIRED',
};
function mapStatus(s) { return STATUS_MAP[(s || '').toUpperCase()] || 'PENDING'; }

// ── Static fallbacks ──────────────────────────────────────────────────────────
const FALLBACK_CRYPTOS = [
  { symbol: 'BTC',  name: 'Bitcoin',   networks: ['BTC'] },
  { symbol: 'ETH',  name: 'Ethereum',  networks: ['ETH'] },
  { symbol: 'USDT', name: 'Tether',    networks: ['ETH', 'BSC', 'TRON', 'POLYGON'] },
  { symbol: 'USDC', name: 'USD Coin',  networks: ['ETH', 'BSC', 'POLYGON'] },
  { symbol: 'BNB',  name: 'BNB',       networks: ['BSC'] },
  { symbol: 'SOL',  name: 'Solana',    networks: ['SOL'] },
  { symbol: 'XRP',  name: 'XRP',       networks: ['XRP'] },
  { symbol: 'DOGE', name: 'Dogecoin',  networks: ['DOGE'] },
];

const FALLBACK_FIATS = [
  { code: 'USD', name: 'US Dollar',         symbol: '$' },
  { code: 'EUR', name: 'Euro',              symbol: '€' },
  { code: 'GBP', name: 'British Pound',     symbol: '£' },
  { code: 'INR', name: 'Indian Rupee',      symbol: '₹' },
  { code: 'BRL', name: 'Brazilian Real',    symbol: 'R$' },
  { code: 'NGN', name: 'Nigerian Naira',    symbol: '₦' },
  { code: 'GHS', name: 'Ghanaian Cedi',     symbol: '₵' },
  { code: 'KES', name: 'Kenyan Shilling',   symbol: 'KSh' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'SGD', name: 'Singapore Dollar',  symbol: 'S$' },
];

const FALLBACK_PAYMENT_METHODS = [
  { id: 'CARD',          name: 'Credit/Debit Card', countries: null },
  { id: 'BANK_TRANSFER', name: 'Bank Transfer',     countries: ['NG','KE','ZA','GH','IN'] },
  { id: 'UPI',           name: 'UPI',               countries: ['IN'] },
  { id: 'PIX',           name: 'Pix',               countries: ['BR'] },
  { id: 'SEPA',          name: 'SEPA Transfer',      countries: ['DE','FR','IT','ES','NL','BE','PL','SE','GB'] },
  { id: 'ACH',           name: 'ACH Transfer',       countries: ['US','CA'] },
];

// ── Dynamic config fetchers ───────────────────────────────────────────────────
async function fetchSupportedCryptos() {
  const cached = cacheGet('cryptos');
  if (cached) return cached;

  // Try multiple possible TransFi API paths
  const paths = ['/supported-currencies', '/currencies', '/crypto-currencies', '/tokens'];
  for (const path of paths) {
    try {
      const { status, data } = await transfiGet(path);
      if (status === 200) {
        const raw = data?.data || data?.currencies || data?.tokens || data || [];
        const items = Array.isArray(raw) ? raw : [];
        // Filter to crypto entries only (have network/type fields)
        const cryptos = items.filter(t => t.type === 'crypto' || t.isCrypto || t.ticker || t.networks);
        const normalized = cryptos.map(t => ({
          symbol:   (t.ticker || t.symbol || t.code || '').toUpperCase(),
          name:     t.name || t.ticker || '',
          networks: t.networks || t.supportedNetworks || [(t.ticker || t.symbol || '').toUpperCase()],
        })).filter(t => t.symbol);
        if (normalized.length > 0) { cacheSet('cryptos', { items: normalized }); return { items: normalized }; }
      }
    } catch (e) { console.warn(`[TransFi] fetchSupportedCryptos ${path}:`, e.message); }
  }

  return { items: FALLBACK_CRYPTOS };
}

async function fetchSupportedFiats() {
  const cached = cacheGet('fiats');
  if (cached) return cached;

  const paths = ['/supported-currencies', '/currencies', '/fiat-currencies'];
  for (const path of paths) {
    try {
      const { status, data } = await transfiGet(path);
      if (status === 200) {
        const raw = data?.data || data?.currencies || data || [];
        const items = Array.isArray(raw) ? raw : [];
        // Filter to fiat entries only
        const fiats = items.filter(f => f.type === 'fiat' || f.isFiat || (!f.networks && !f.isCrypto));
        const normalized = fiats.map(f => ({
          code:   (f.code || f.ticker || f.currency || '').toUpperCase(),
          name:   f.name || f.code || '',
          symbol: f.symbol || f.code || '',
        })).filter(f => f.code && f.code.length === 3);
        if (normalized.length > 0) { cacheSet('fiats', { items: normalized }); return { items: normalized }; }
      }
    } catch (e) { console.warn(`[TransFi] fetchSupportedFiats ${path}:`, e.message); }
  }

  return { items: FALLBACK_FIATS };
}

async function fetchSupportedPaymentMethods(countryCode) {
  const key = `pm_${countryCode || 'all'}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  const paths = countryCode
    ? [`/payment-methods?country=${countryCode}`, `/payment-methods?countryCode=${countryCode}`, '/payment-methods']
    : ['/payment-methods'];

  for (const path of paths) {
    try {
      const { status, data } = await transfiGet(path);
      if (status === 200) {
        const items = data?.data || data?.paymentMethods || data || [];
        const normalized = Array.isArray(items) ? items.map(m => ({
          id:   m.code || m.id || m.method || '',
          name: m.name || m.label || m.code || '',
        })).filter(m => m.id) : [];
        if (normalized.length > 0) { cacheSet(key, { items: normalized }); return { items: normalized }; }
      }
    } catch (e) { console.warn(`[TransFi] fetchPaymentMethods ${path}:`, e.message); }
  }

  const fallback = countryCode
    ? FALLBACK_PAYMENT_METHODS.filter(m => !m.countries || m.countries.includes(countryCode))
    : FALLBACK_PAYMENT_METHODS;
  return { items: fallback };
}

async function fetchSupportedCountries() {
  const cached = cacheGet('countries');
  if (cached) return cached;

  const paths = ['/supported-countries', '/countries'];
  for (const path of paths) {
    try {
      const { status, data } = await transfiGet(path);
      if (status === 200) {
        const items = data?.data || data?.countries || data || [];
        const normalized = Array.isArray(items)
          ? items.map(c => typeof c === 'string' ? c : (c.code || c.iso || c.countryCode || '')).filter(Boolean)
          : [];
        if (normalized.length > 0) { cacheSet('countries', { items: normalized }); return { items: normalized }; }
      }
    } catch (e) { console.warn(`[TransFi] fetchSupportedCountries ${path}:`, e.message); }
  }

  return { items: [] };
}

// ── Quote fetchers (onramp / offramp) ──────────────────────────────────────────
async function fetchBuyQuote({ fiatCurrency, fiatAmount, cryptoCurrency, cryptoNetwork, country, paymentMethod }) {
  const params = new URLSearchParams();
  if (fiatCurrency)   params.set('fiatTicker', fiatCurrency.toUpperCase());
  if (fiatAmount)     params.set('fiatAmount', String(fiatAmount));
  if (cryptoCurrency) params.set('cryptoTicker', cryptoCurrency.toUpperCase());
  if (cryptoNetwork)  params.set('network', cryptoNetwork.toUpperCase());
  if (country)        params.set('country', country.toUpperCase());
  if (paymentMethod)  params.set('paymentMethod', paymentMethod);
  const qs = params.toString();

  const bases = [API_BASE_V3, API_BASE, 'https://api.transfi.com'];
  const paths = ['/buy/quotes', '/quotes', '/onramp/quotes', '/v3/buy/quotes'];
  const debug = [];
  for (const base of bases) {
    for (const path of paths) {
      try {
        const { status, data } = await transfiGet(`${path}?${qs}`, base);
        debug.push({ url: `${base}${path}`, status, snippet: JSON.stringify(data).substring(0, 200) });
        if (status === 200) {
          const d = data?.data || data;
          const rate    = parseFloat(d?.rate || d?.exchangeRate || d?.price || d?.fiatToCryptoRate || d?.rate_value);
          const crypto  = parseFloat(d?.cryptoAmount || d?.toAmount || d?.destinationAmount || d?.estimatedAmount || d?.amount);
          const fee     = d?.fee != null ? parseFloat(d.fee) : (d?.fees != null ? parseFloat(d.fees) : null);
          if (!isNaN(rate) || !isNaN(crypto)) {
            return { rate: !isNaN(rate) ? rate : null, cryptoAmount: !isNaN(crypto) ? crypto : null, fee, raw: d };
          }
        }
      } catch (e) { debug.push({ url: `${base}${path}`, error: e.message }); }
    }
  }
  return { rate: null, cryptoAmount: null, fee: null, raw: null, debug };
}

async function fetchSellQuote({ fiatCurrency, cryptoCurrency, cryptoNetwork, cryptoAmount, country, paymentMethod }) {
  const params = new URLSearchParams();
  if (fiatCurrency)   params.set('fiatTicker', fiatCurrency.toUpperCase());
  if (cryptoCurrency) params.set('cryptoTicker', cryptoCurrency.toUpperCase());
  if (cryptoNetwork)  params.set('network', cryptoNetwork.toUpperCase());
  if (cryptoAmount)   params.set('cryptoAmount', String(cryptoAmount));
  if (country)        params.set('country', country.toUpperCase());
  if (paymentMethod)  params.set('paymentMethod', paymentMethod);
  const qs = params.toString();

  const bases = [API_BASE_V3, API_BASE, ''];
  for (const base of bases) {
    for (const path of ['/sell/quotes', '/quotes', '/offramp/quotes']) {
      try {
        const { status, data } = await transfiGet(`${path}?${qs}`, base || 'https://api.transfi.com');
        console.log(`[TransFi] sellQuote ${base}${path}?${qs} → ${status}`);
        if (status === 200) {
          const d = data?.data || data;
          const rate   = parseFloat(d?.rate || d?.exchangeRate || d?.price || d?.cryptoToFiatRate || d?.rate_value);
          const fiat   = parseFloat(d?.fiatAmount || d?.toAmount || d?.destinationAmount || d?.estimatedAmount || d?.amount);
          const fee    = d?.fee != null ? parseFloat(d.fee) : (d?.fees != null ? parseFloat(d.fees) : null);
          if (!isNaN(rate) || !isNaN(fiat)) {
            return { rate: !isNaN(rate) ? rate : null, fiatAmount: !isNaN(fiat) ? fiat : null, fee, raw: d };
          }
        }
      } catch (e) { console.warn(`[TransFi] sellQuote ${path}:`, e.message); }
    }
  }
  return { rate: null, fiatAmount: null, fee: null, raw: null };
}

// ── Main Handler ──────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });

    const body   = await req.json().catch(() => ({}));
    const base44 = createClientFromRequest(req);

    // ── Dynamic config endpoints ────────────────────────────────────────────
    if (body.action === 'getSupportedCryptos')       return Response.json(await fetchSupportedCryptos());
    if (body.action === 'getSupportedFiats')         return Response.json(await fetchSupportedFiats());
    if (body.action === 'getSupportedCountries')     return Response.json(await fetchSupportedCountries());
    if (body.action === 'getSupportedPaymentMethods') {
      return Response.json(await fetchSupportedPaymentMethods(body.country || null));
    }

    // ── Live quotes (onramp / offramp) ──────────────────────────────────────
    if (body.action === 'getBuyQuote') {
      const { fiatCurrency, fiatAmount, cryptoCurrency, cryptoNetwork, country, paymentMethod } = body.params || {};
      if (!fiatAmount || parseFloat(fiatAmount) <= 0) return Response.json({ error: 'Invalid amount' }, { status: 400 });
      return Response.json(await fetchBuyQuote({ fiatCurrency, fiatAmount, cryptoCurrency, cryptoNetwork, country, paymentMethod }));
    }
    if (body.action === 'getSellQuote') {
      const { fiatCurrency, cryptoCurrency, cryptoNetwork, cryptoAmount, country, paymentMethod } = body.params || {};
      if (!cryptoAmount || parseFloat(cryptoAmount) <= 0) return Response.json({ error: 'Invalid amount' }, { status: 400 });
      return Response.json(await fetchSellQuote({ fiatCurrency, cryptoCurrency, cryptoNetwork, cryptoAmount, country, paymentMethod }));
    }

    // ── Create order (generates hosted widget URL) ──────────────────────────
    if (body.action === 'createOrder') {
      const { walletAddress, fiatAmount, fiatCurrency, cryptoCurrency, cryptoNetwork, paymentType, country } = body.params || {};

      if (!walletAddress)  return Response.json({ error: 'Wallet address is required' }, { status: 400 });
      if (!cryptoCurrency) return Response.json({ error: 'Crypto currency is required' }, { status: 400 });
      if (!fiatAmount || parseFloat(fiatAmount) <= 0) return Response.json({ error: 'Invalid fiat amount' }, { status: 400 });

      const user = await base44.auth.me().catch(() => null);

      // Build widget params for TransFi hosted widget
      const widgetParams = {
        cryptoTicker:  cryptoCurrency.toUpperCase(),
        fiatTicker:    (fiatCurrency || 'USD').toUpperCase(),
        fiatAmount:    String(fiatAmount),
        walletAddress,
      };
      if (cryptoNetwork) widgetParams.network = cryptoNetwork;
      if (paymentType === 'bank') widgetParams.paymentCode = `${(fiatCurrency || 'USD').toUpperCase()}_BANK_TRANSFER`;
      if (user?.email)   widgetParams.email = user.email;
      if (country)       widgetParams.country = country;

      const paymentUrl = buildWidgetUrl(widgetParams);
      console.log('[TransFi] Widget URL built for', cryptoCurrency, fiatAmount, fiatCurrency, 'MID:', getMid().substring(0, 6) + '...');

      // Persist order intent
      let savedOrderId = null;
      try {
        const saved = await base44.asServiceRole.entities.TransfiOrder.create({
          transfi_order_id: `intent_${Date.now()}`,
          user_email:       user?.email || 'guest',
          fiat_amount:      parseFloat(fiatAmount) || 0,
          fiat_currency:    fiatCurrency || 'USD',
          crypto_currency:  cryptoCurrency,
          crypto_network:   cryptoNetwork || '',
          wallet_address:   walletAddress,
          payment_type:     paymentType || 'card',
          status:           'PENDING',
          payment_url:      paymentUrl,
          last_updated:     new Date().toISOString(),
        });
        savedOrderId = saved.id;
      } catch (e) {
        console.warn('[TransFi] Could not save order intent:', e.message);
      }

      return Response.json({ paymentUrl, orderId: savedOrderId });
    }

    // ── Get order status ────────────────────────────────────────────────────
    if (body.action === 'getOrderStatus') {
      const { orderId } = body;
      if (!orderId) return Response.json({ error: 'orderId required' }, { status: 400 });

      const orders = await base44.asServiceRole.entities.TransfiOrder.filter({ id: orderId });
      if (!orders.length) return Response.json({ error: 'Order not found' }, { status: 404 });

      const order = orders[0];

      // Try live sync if we have a real TransFi order ID
      if (order.transfi_order_id && !order.transfi_order_id.startsWith('intent_')) {
        try {
          const { status, data } = await transfiGet(`/orders/${order.transfi_order_id}`);
          if (status === 200 && data?.status) {
            const mapped = mapStatus(data.status);
            if (mapped !== order.status) {
              await base44.asServiceRole.entities.TransfiOrder.update(order.id, {
                status:       mapped,
                raw_response: JSON.stringify(data),
                last_updated: new Date().toISOString(),
              });
              order.status = mapped;
            }
          }
        } catch (e) { console.warn('[TransFi] Live status fetch failed:', e.message); }
      }

      return Response.json({
        id:             order.id,
        transfiOrderId: order.transfi_order_id,
        status:         order.status,
        fiatAmount:     order.fiat_amount,
        fiatCurrency:   order.fiat_currency,
        cryptoCurrency: order.crypto_currency,
        cryptoNetwork:  order.crypto_network,
        walletAddress:  order.wallet_address,
        paymentUrl:     order.payment_url,
        lastUpdated:    order.last_updated,
        createdAt:      order.created_date,
      });
    }

    // ── List user orders ────────────────────────────────────────────────────
    if (body.action === 'listMyOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      const orders = await base44.asServiceRole.entities.TransfiOrder.filter({ user_email: user.email }, '-created_date', 20);
      return Response.json({ orders });
    }

    // ── Admin: list all orders ──────────────────────────────────────────────
    if (body.action === 'adminListOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (user?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
      const { filterStatus, filterEmail, limit = 50 } = body;
      const filter = {};
      if (filterStatus) filter.status    = filterStatus;
      if (filterEmail)  filter.user_email = filterEmail;
      const orders = await base44.asServiceRole.entities.TransfiOrder.filter(filter, '-created_date', limit);
      return Response.json({ orders });
    }

    // ── Webhook (from TransFi → update order) ──────────────────────────────
    if (body.action === 'webhook') {
      // Webhook signature verification using TRANSFI_WEBHOOK_SECRET
      const rawSig = body._signature || '';
      const secret = getWebhookSecret();
      if (secret && rawSig) {
        const expected = createHmac('sha256', secret).update(JSON.stringify(body.payload || body)).digest('hex');
        if (rawSig !== expected) {
          console.warn('[TransFi] Webhook signature mismatch');
          return Response.json({ error: 'Invalid signature' }, { status: 401 });
        }
      }

      const payload = body.payload || body;
      const { orderId, status, transactionId } = payload;

      console.log('[TransFi] Webhook received:', JSON.stringify(payload).substring(0, 200));

      if (!orderId && !transactionId) return Response.json({ received: true, note: 'no orderId' });

      const mappedStatus = mapStatus(status);
      const lookupId = orderId || transactionId;

      try {
        const orders = await base44.asServiceRole.entities.TransfiOrder.filter({ transfi_order_id: lookupId });
        if (orders.length > 0) {
          await base44.asServiceRole.entities.TransfiOrder.update(orders[0].id, {
            status:          mappedStatus,
            webhook_payload: JSON.stringify(payload),
            last_updated:    new Date().toISOString(),
          });
          console.log('[TransFi] Webhook updated order', orders[0].id, '→', mappedStatus);
        } else {
          // Create new record from webhook if order not found (e.g. webhook arrived before DB save)
          await base44.asServiceRole.entities.TransfiOrder.create({
            transfi_order_id: lookupId,
            user_email:       payload.email || 'webhook',
            fiat_amount:      parseFloat(payload.fiatAmount) || 0,
            fiat_currency:    payload.fiatCurrency || 'USD',
            crypto_currency:  payload.cryptoCurrency || '',
            crypto_network:   payload.network || '',
            wallet_address:   payload.walletAddress || '',
            payment_type:     'card',
            status:           mappedStatus,
            webhook_payload:  JSON.stringify(payload),
            last_updated:     new Date().toISOString(),
          });
          console.log('[TransFi] Webhook: created new order record for', lookupId);
        }
      } catch (e) {
        console.error('[TransFi] Webhook DB error:', e.message);
      }

      return Response.json({ received: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });

  } catch (err) {
    console.error('[TransFi] Unhandled error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});