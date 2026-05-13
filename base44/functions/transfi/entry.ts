// TransFi Ramp — official API auth + dynamic config + order management
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

// Always read fresh from env — never cache at module level
function getApiKey()    { return (Deno.env.get('TRANSFI_API_KEY')    || '').replace(/\s+/g, ''); }
function getSecret()    { return (Deno.env.get('TRANSFI_SECRET')     || '').replace(/\s+/g, ''); }
function getMid()       { return (Deno.env.get('TRANSFI_MID')        || '').replace(/\s+/g, ''); }
function getWidgetBase(){ return (Deno.env.get('TRANSFI_WIDGET_URL') || 'https://sandbox-buy.transfi.com').replace(/\s+/g, '').replace(/\/+$/, ''); }
function getApiBase()   { return (Deno.env.get('TRANSFI_BASE_URL')   || 'https://sandbox-api.transfi.com/v3').replace(/\s+/g, '').replace(/\/+$/, ''); }

// ── Auth helpers ──────────────────────────────────────────────────────────────

function buildSignedUrl(params) {
  const apiKey = getApiKey();
  const secret = getSecret();
  const ordered = { apiKey, ...params };
  const qs = Object.entries(ordered)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  const signature = createHmac('sha256', secret).update(qs).digest('base64');
  return `${getWidgetBase()}/?${qs}&signature=${encodeURIComponent(signature)}`;
}

function apiHeaders() {
  // Official TransFi API: Basic Auth (apiKey:secret) + mid header
  return {
    'Authorization': 'Basic ' + btoa(`${getApiKey()}:${getSecret()}`),
    'mid': getMid(),
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
}

async function transfiGet(path) {
  const url = `${getApiBase()}${path}`;
  const res = await fetch(url, { headers: apiHeaders() });
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: { raw: text } }; }
}

// ── In-process cache (lives for the duration of the isolate) ─────────────────
const _cache = {};
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

function cacheGet(key) {
  const entry = _cache[key];
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) { delete _cache[key]; return null; }
  return entry.data;
}
function cacheSet(key, data) { _cache[key] = { data, ts: Date.now() }; }

// ── Status map: TransFi → internal ───────────────────────────────────────────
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

// ── Static fallbacks (used when API is unavailable) ──────────────────────────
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
  { code: 'USD', name: 'US Dollar',        symbol: '$' },
  { code: 'EUR', name: 'Euro',             symbol: '€' },
  { code: 'GBP', name: 'British Pound',    symbol: '£' },
  { code: 'INR', name: 'Indian Rupee',     symbol: '₹' },
  { code: 'BRL', name: 'Brazilian Real',   symbol: 'R$' },
  { code: 'NGN', name: 'Nigerian Naira',   symbol: '₦' },
  { code: 'GHS', name: 'Ghanaian Cedi',    symbol: '₵' },
  { code: 'KES', name: 'Kenyan Shilling',  symbol: 'KSh' },
  { code: 'AUD', name: 'Australian Dollar',symbol: 'A$' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
];

const FALLBACK_PAYMENT_METHODS = [
  { id: 'CARD',          name: 'Credit/Debit Card',  countries: null },
  { id: 'BANK_TRANSFER', name: 'Bank Transfer',      countries: ['NG','KE','ZA','GH','IN'] },
  { id: 'UPI',           name: 'UPI',                countries: ['IN'] },
  { id: 'PIX',           name: 'Pix',                countries: ['BR'] },
  { id: 'SEPA',          name: 'SEPA Transfer',       countries: ['DE','FR','IT','ES','NL','BE','PL','SE','GB'] },
  { id: 'ACH',           name: 'ACH Transfer',        countries: ['US','CA'] },
  { id: 'MPESA',         name: 'M-Pesa',              countries: ['KE'] },
  { id: 'GCASH',         name: 'GCash',               countries: ['PH'] },
];

const FALLBACK_COUNTRIES = [
  'US','CA','GB','DE','FR','IT','ES','NL','BE','AU','NZ',
  'SG','JP','IN','BR','PH','ID','TH','VN','MY','NG','KE','ZA','GH',
];

// ── Dynamic config fetchers ───────────────────────────────────────────────────

async function fetchSupportedCryptos() {
  const cached = cacheGet('cryptos');
  if (cached) return cached;

  try {
    // TransFi v3: GET /tokens or /crypto-currencies
    const { status, data } = await transfiGet('/tokens');
    if (status === 200) {
      const items = data?.data || data?.tokens || data || [];
      const normalized = Array.isArray(items) ? items.map(t => ({
        symbol:   (t.ticker || t.symbol || t.code || '').toUpperCase(),
        name:     t.name || t.ticker || '',
        networks: t.networks || t.supportedNetworks || [t.ticker],
        minBuy:   t.minBuyAmount || t.min || null,
        maxBuy:   t.maxBuyAmount || t.max || null,
      })).filter(t => t.symbol) : [];

      if (normalized.length > 0) {
        cacheSet('cryptos', { items: normalized, source: 'api' });
        return { items: normalized, source: 'api' };
      }
    }
    console.warn('[TransFi] /tokens returned unexpected data, status:', status);
  } catch (e) {
    console.warn('[TransFi] fetchSupportedCryptos failed:', e.message);
  }

  return { items: FALLBACK_CRYPTOS, source: 'fallback' };
}

async function fetchSupportedFiats() {
  const cached = cacheGet('fiats');
  if (cached) return cached;

  try {
    const { status, data } = await transfiGet('/fiat-currencies');
    if (status === 200) {
      const items = data?.data || data?.currencies || data || [];
      const normalized = Array.isArray(items) ? items.map(f => ({
        code:   (f.code || f.ticker || f.currency || '').toUpperCase(),
        name:   f.name || f.code || '',
        symbol: f.symbol || f.code || '',
        countries: f.countries || f.supportedCountries || null,
      })).filter(f => f.code) : [];

      if (normalized.length > 0) {
        cacheSet('fiats', { items: normalized, source: 'api' });
        return { items: normalized, source: 'api' };
      }
    }
  } catch (e) {
    console.warn('[TransFi] fetchSupportedFiats failed:', e.message);
  }

  return { items: FALLBACK_FIATS, source: 'fallback' };
}

async function fetchSupportedPaymentMethods(countryCode) {
  const cacheKey = `payment_methods_${countryCode || 'all'}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  try {
    const path = countryCode
      ? `/payment-methods?country=${countryCode}`
      : '/payment-methods';
    const { status, data } = await transfiGet(path);
    if (status === 200) {
      const items = data?.data || data?.paymentMethods || data || [];
      const normalized = Array.isArray(items) ? items.map(m => ({
        id:        m.code || m.id || m.method || '',
        name:      m.name || m.label || m.code || '',
        countries: m.countries || m.supportedCountries || null,
      })).filter(m => m.id) : [];

      if (normalized.length > 0) {
        cacheSet(cacheKey, { items: normalized, source: 'api' });
        return { items: normalized, source: 'api' };
      }
    }
  } catch (e) {
    console.warn('[TransFi] fetchSupportedPaymentMethods failed:', e.message);
  }

  const fallback = countryCode
    ? FALLBACK_PAYMENT_METHODS.filter(m => !m.countries || m.countries.includes(countryCode))
    : FALLBACK_PAYMENT_METHODS;
  return { items: fallback, source: 'fallback' };
}

async function fetchSupportedCountries() {
  const cached = cacheGet('countries');
  if (cached) return cached;

  try {
    const { status, data } = await transfiGet('/supported-countries');
    if (status === 200) {
      const items = data?.data || data?.countries || data || [];
      const normalized = Array.isArray(items)
        ? items.map(c => typeof c === 'string' ? c : (c.code || c.iso || c.country || '')).filter(Boolean)
        : [];

      if (normalized.length > 0) {
        cacheSet('countries', { items: normalized, source: 'api' });
        return { items: normalized, source: 'api' };
      }
    }
  } catch (e) {
    console.warn('[TransFi] fetchSupportedCountries failed:', e.message);
  }

  return { items: FALLBACK_COUNTRIES, source: 'fallback' };
}

// ── Main Handler ──────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const body = await req.json().catch(() => ({}));
    const base44 = createClientFromRequest(req);

    // ── DYNAMIC CONFIG ENDPOINTS ─────────────────────────────────────────────

    if (body.action === 'getSupportedCryptos') {
      const result = await fetchSupportedCryptos();
      return Response.json(result);
    }

    if (body.action === 'getSupportedFiats') {
      const result = await fetchSupportedFiats();
      return Response.json(result);
    }

    if (body.action === 'getSupportedPaymentMethods') {
      const result = await fetchSupportedPaymentMethods(body.country || null);
      return Response.json(result);
    }

    if (body.action === 'getSupportedCountries') {
      const result = await fetchSupportedCountries();
      return Response.json(result);
    }

    // ── CREATE ORDER ─────────────────────────────────────────────────────────
    if (body.action === 'createOrder') {
      const { walletAddress, fiatAmount, fiatCurrency, cryptoCurrency, cryptoNetwork, paymentType, country } = body.params || {};

      if (!walletAddress)  return Response.json({ error: 'Wallet address is required' }, { status: 400 });
      if (!cryptoCurrency) return Response.json({ error: 'Crypto currency is required' }, { status: 400 });
      if (!fiatAmount || parseFloat(fiatAmount) <= 0) return Response.json({ error: 'Invalid fiat amount' }, { status: 400 });

      const user = await base44.auth.me().catch(() => null);

      const widgetParams = {
        cryptoTicker:  cryptoCurrency.toUpperCase(),
        fiatTicker:    (fiatCurrency || 'USD').toUpperCase(),
        fiatAmount:    String(fiatAmount),
        walletAddress,
      };
      if (cryptoNetwork)  widgetParams.cryptoNetwork = cryptoNetwork;
      if (paymentType === 'bank') widgetParams.paymentCode = `${(fiatCurrency || 'USD').toUpperCase()}_BANK_TRANSFER`;
      if (user?.email)    widgetParams.email = user.email;

      const paymentUrl = buildSignedUrl(widgetParams);
      console.log('[TransFi] Widget URL generated for', cryptoCurrency, fiatAmount, fiatCurrency);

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

    // ── GET ORDER STATUS ──────────────────────────────────────────────────────
    if (body.action === 'getOrderStatus') {
      const { orderId } = body;
      if (!orderId) return Response.json({ error: 'orderId required' }, { status: 400 });

      const orders = await base44.asServiceRole.entities.TransfiOrder.filter({ id: orderId });
      if (!orders.length) return Response.json({ error: 'Order not found' }, { status: 404 });

      const order = orders[0];

      if (order.transfi_order_id && !order.transfi_order_id.startsWith('intent_')) {
        try {
          const { status, data } = await transfiGet(`/orders/${order.transfi_order_id}`);
          if (status === 200 && data?.status) {
            const mapped = STATUS_MAP[(data.status || '').toUpperCase()] || order.status;
            if (mapped !== order.status) {
              await base44.asServiceRole.entities.TransfiOrder.update(order.id, {
                status:       mapped,
                raw_response: JSON.stringify(data),
                last_updated: new Date().toISOString(),
              });
              order.status = mapped;
            }
          }
        } catch (e) {
          console.warn('[TransFi] Live status fetch failed:', e.message);
        }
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

    // ── LIST USER ORDERS ──────────────────────────────────────────────────────
    if (body.action === 'listMyOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

      const orders = await base44.asServiceRole.entities.TransfiOrder.filter(
        { user_email: user.email },
        '-created_date',
        20
      );
      return Response.json({ orders });
    }

    // ── ADMIN: LIST ALL ORDERS ────────────────────────────────────────────────
    if (body.action === 'adminListOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (user?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

      const { filterStatus, filterEmail, limit = 50 } = body;
      const filter = {};
      if (filterStatus) filter.status = filterStatus;
      if (filterEmail)  filter.user_email = filterEmail;

      const orders = await base44.asServiceRole.entities.TransfiOrder.filter(filter, '-created_date', limit);
      return Response.json({ orders });
    }

    // ── WEBHOOK ───────────────────────────────────────────────────────────────
    if (body.action === 'webhook') {
      const payload = body.payload || body;
      const { orderId, status, transactionId } = payload;

      console.log('[TransFi] Webhook received:', JSON.stringify(payload).substring(0, 200));

      if (!orderId && !transactionId) {
        return Response.json({ received: true, note: 'no orderId' });
      }

      const mappedStatus = STATUS_MAP[(status || '').toUpperCase()] || 'PENDING';

      try {
        const lookupId = orderId || transactionId;
        const orders = await base44.asServiceRole.entities.TransfiOrder.filter({ transfi_order_id: lookupId });

        if (orders.length > 0) {
          await base44.asServiceRole.entities.TransfiOrder.update(orders[0].id, {
            status:          mappedStatus,
            webhook_payload: JSON.stringify(payload),
            last_updated:    new Date().toISOString(),
          });
          console.log('[TransFi] Webhook: updated order', orders[0].id, '→', mappedStatus);
        } else {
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