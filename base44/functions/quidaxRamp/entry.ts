/**
 * Quidax Ramp Backend Integration
 *
 * Secure server-side client for the Quidax Ramp (On/Off Ramp) API.
 * All API communication happens here — the private key never reaches the frontend.
 *
 * Actions (passed as body.action):
 *   health             — service health check
 *   payment-methods    — GET  /merchants/payment_methods
 *   banks              — GET  /merchants/custodial/banks
 *   buy-quote          — GET  /merchants/purchase_quotes/buy
 *   sell-quote         — GET  /merchants/purchase_quotes/sell
 *   initiate-buy       — POST /merchants/custodial/on_ramp_transactions/initiate
 *   initiate-sell      — POST /merchants/custodial/off_ramp_transactions/initiate (+ add bank account)
 *   track-on-ramp      — GET  /merchants/on_ramp_transaction/:reference
 *   track-off-ramp     — GET  /merchants/off_ramp_transaction/:reference
 *   my-orders          — list QuidaxRampOrder records by email
 *
 * Secrets (server-only):
 *   QUIDAX_RAMP_PUBLIC_KEY  — Ramp public key
 *   QUIDAX_RAMP_SECRET_KEY  — Ramp private/secret key (x-private-key header)
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const RAMP_BASE_URL = 'https://ramp-be.quidax.io/api/v1';
const EXCHANGE_URL  = 'https://openapi.quidax.io/exchange-open-api/api/v1';
const VALID_SIDES = ['on_ramp', 'off_ramp'];
const VALID_CURRENCIES = ['ngn', 'ghs'];
const VALID_TOKENS = ['usdt', 'usdc'];

// Fixed pricing model: the displayed rate is always the Quidax live rate
// (from the public market ticker) with a flat ±₦20 adjustment.
// Buy:  SwapX rate = live rate + ₦20 → user receives less crypto
// Sell: SwapX rate = live rate - ₦20 → user receives less fiat
const BUY_SPREAD = 20;
const SELL_SPREAD = 20;

/**
 * Fetch the Quidax live rate for a token/fiat pair from the public market ticker.
 * Returns the `last` traded price as a number, or null if unavailable.
 */
async function getLiveRate(token, currency) {
  const pair = `${token}${currency}`; // e.g. usdtngn, usdtghs
  try {
    const res = await fetch(`${EXCHANGE_URL}/markets/tickers/${pair}`, {
      headers: { accept: 'application/json' },
    });
    const data = await res.json().catch(() => ({}));
    const ticker = data?.data?.[pair]?.ticker || data?.data?.ticker || data?.ticker;
    const last = parseFloat(ticker?.last);
    if (!isNaN(last) && last > 0) {
      console.log(`[QuidaxRamp] Live rate ${pair}: ${last} (last trade)`);
      return last;
    }
    console.warn(`[QuidaxRamp] No live rate for ${pair}:`, JSON.stringify(data).substring(0, 200));
    return null;
  } catch (e) {
    console.error(`[QuidaxRamp] Failed to fetch live rate for ${pair}:`, e.message);
    return null;
  }
}

function getPublicKey() { return (Deno.env.get('QUIDAX_RAMP_PUBLIC_KEY') || '').trim(); }
function getSecretKey()  { return (Deno.env.get('QUIDAX_RAMP_SECRET_KEY')  || '').trim(); }

function maskKey(k) {
  if (!k) return '(empty)';
  if (k.length <= 10) return k.slice(0, 2) + '…';
  return k.slice(0, 6) + '…' + k.slice(-4);
}

function genReference() {
  return `SWX-RAMP-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Map raw Ramp API status strings to our internal status enum. */
function normalizeStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (/success|complete|done|settled/.test(s)) return 'completed';
  if (/fail|reject|error/.test(s)) return 'failed';
  if (/expire|timeout/.test(s)) return 'expired';
  if (/process|verif|confirm|execut|payout|send/.test(s)) return 'processing';
  if (/pending|await|wait/.test(s)) return 'pending_payment';
  return 'initiated';
}

async function logError(base44, action, message, context) {
  try {
    await base44.asServiceRole.entities.ErrorLog.create({
      level: 'error',
      source: 'quidaxRamp',
      action,
      message,
      context: JSON.stringify(context),
    });
  } catch (e) {
    console.error('[QuidaxRamp] Failed to persist error log:', e.message);
  }
}

// ── Secure Ramp API client ────────────────────────────────────────────────────
class RampClient {
  constructor() {
    const secret = getSecretKey();
    const publicKey = getPublicKey();
    if (!secret) throw new Error('QUIDAX_RAMP_SECRET_KEY is not configured');
    this.secret = secret;
    this.publicKey = publicKey;
  }

  async _request(method, path, { query, body } = {}) {
    let url = RAMP_BASE_URL + path;
    if (query) {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) {
        if (v != null && v !== '') params.set(k, String(v));
      }
      const qs = params.toString();
      if (qs) url += '?' + qs;
    }
    const headers = { accept: 'application/json', 'x-private-key': this.secret };
    if (this.publicKey) headers['x-public-key'] = this.publicKey;
    const opts = { method, headers };
    if (body != null) {
      headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    console.log(`[QuidaxRamp] ${method} ${url} (key=${maskKey(this.secret)})`);
    if (body != null) console.log(`[QuidaxRamp] Request payload: ${JSON.stringify(body)}`);
    const start = Date.now();
    let res, text;
    try {
      res = await fetch(url, opts);
      text = await res.text();
    } catch (err) {
      throw new Error(`Ramp API request failed: ${err.message}`);
    }
    const elapsed = Date.now() - start;
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    console.log(`[QuidaxRamp] → HTTP ${res.status} in ${elapsed}ms`);
    if (res.status !== 200) console.warn(`[QuidaxRamp] Response body: ${text}`);
    return { status: res.status, data };
  }

  getPaymentMethods({ currency, side }) {
    return this._request('GET', '/merchants/payment_methods', { query: { currency, side } });
  }

  getBanks({ country }) {
    return this._request('GET', '/merchants/custodial/banks', { query: { country } });
  }

  getBuyQuote({ currency, token, fiatAmount, tokenNetwork }) {
    return this._request('GET', '/merchants/purchase_quotes/buy', {
      query: { currency, token, fiat_amount: fiatAmount, token_network: tokenNetwork },
    });
  }

  getSellQuote({ token, currency, tokenAmount, tokenNetwork }) {
    return this._request('GET', '/merchants/purchase_quotes/sell', {
      query: { token, currency, token_amount: tokenAmount, token_network: tokenNetwork },
    });
  }

  initiateOnRamp({ fromCurrency, toCurrency, fromAmount, merchantReference, customer, walletAddress }) {
    return this._request('POST', '/merchants/custodial/on_ramp_transactions/initiate', {
      body: {
        from_currency: fromCurrency,
        to_currency: toCurrency,
        from_amount: String(fromAmount),
        merchant_reference: merchantReference,
        customer,
        wallet_address: walletAddress,
      },
    });
  }

  initiateOffRamp({ fromCurrency, toCurrency, fromAmount, network, merchantReference, customer }) {
    return this._request('POST', '/merchants/custodial/off_ramp_transactions/initiate', {
      body: {
        from_currency: fromCurrency,
        to_currency: toCurrency,
        from_amount: String(fromAmount),
        network,
        merchant_reference: merchantReference,
        customer,
      },
    });
  }

  addBankAccount({ merchantReference, bankCode, accountNumber }) {
    return this._request('POST', `/merchants/custodial/off_ramp_transactions/${merchantReference}/bank_account`, {
      body: { merchant_reference: merchantReference, bank_code: bankCode, account_number: accountNumber },
    });
  }

  getOnRampTransaction({ reference }) {
    return this._request('GET', `/merchants/on_ramp_transaction/${reference}`);
  }

  getOffRampTransaction({ reference }) {
    return this._request('GET', `/merchants/off_ramp_transaction/${reference}`);
  }
}

/** Extract common fields from a Ramp API transaction response. */
function extractTxn(apiData, side) {
  const d = apiData?.data || apiData || {};
  return {
    reference: d.reference || d.merchant_reference || d.id,
    rampStatus: d.status || d.state,
    status: normalizeStatus(d.status || d.state),
    depositAddress: d.deposit_address || d.wallet_address?.address || d.address || d.payment_address,
    paymentUrl: d.payment_url || d.authorization_url || d.url,
    txHash: d.tx_hash || d.transaction_hash || d.hash,
    fiatAmount: d.fiat_amount || d.from_amount,
    cryptoAmount: d.crypto_amount || d.to_amount || d.token_amount,
    fiatCurrency: d.fiat_currency || d.from_currency,
    cryptoCurrency: d.crypto_currency || d.to_currency || d.token,
    network: d.network || d.token_network,
  };
}

// ── Request handler ───────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  try {
    let body = {};
    if (req.method === 'POST' || req.method === 'PUT') {
      try { body = await req.json(); } catch { body = {}; }
    }
    const url = new URL(req.url);
    const action = body.action || url.searchParams.get('action') || '';

    // ── Health ────────────────────────────────────────────────────────────────
    if (action === '' || action === 'health') {
      return Response.json({ ok: true, service: 'quidax-ramp', configured: !!getSecretKey() });
    }

    // ── Initialise client ────────────────────────────────────────────────────
    let client;
    try {
      client = new RampClient();
    } catch (e) {
      console.error('[QuidaxRamp] Client init failed:', e.message);
      await logError(base44, action, e.message, {});
      return Response.json({ ok: false, error: 'Ramp API is not configured' }, { status: 503 });
    }

    // ── Reference data ───────────────────────────────────────────────────────
    switch (action) {

      case 'payment-methods': {
        const currency = (body.currency || 'ngn').toLowerCase();
        const side = (body.side || 'on_ramp').toLowerCase();
        if (!VALID_SIDES.includes(side)) return Response.json({ ok: false, error: 'Invalid side' }, { status: 400 });
        if (!VALID_CURRENCIES.includes(currency)) return Response.json({ ok: false, error: 'Invalid currency' }, { status: 400 });
        const { status, data } = await client.getPaymentMethods({ currency, side });
        if (status !== 200) {
          await logError(base44, action, `HTTP ${status}`, { currency, side, status });
          return Response.json({ ok: false, error: 'Failed to fetch payment methods', detail: data }, { status: 502 });
        }
        return Response.json(data);
      }

      case 'banks': {
        const country = (body.country || 'NG').toUpperCase();
        const { status, data } = await client.getBanks({ country });
        if (status !== 200) {
          await logError(base44, action, `HTTP ${status}`, { country, status });
          return Response.json({ ok: false, error: 'Failed to fetch banks', detail: data }, { status: 502 });
        }
        return Response.json(data);
      }

      case 'buy-quote': {
        const currency = (body.currency || 'ngn').toLowerCase();
        const token = (body.token || 'usdt').toLowerCase();
        const tokenNetwork = body.network;
        const fiatAmount = body.fiatAmount;
        if (!fiatAmount || isNaN(parseFloat(fiatAmount))) return Response.json({ ok: false, error: 'Invalid amount' }, { status: 400 });
        if (!VALID_CURRENCIES.includes(currency)) return Response.json({ ok: false, error: 'Invalid currency' }, { status: 400 });
        if (!VALID_TOKENS.includes(token)) return Response.json({ ok: false, error: 'Invalid token' }, { status: 400 });
        if (!tokenNetwork) return Response.json({ ok: false, error: 'Network required' }, { status: 400 });
        // Call the Ramp quote endpoint for min/max validation only — the rate is NOT derived from it.
        const { status, data } = await client.getBuyQuote({ currency, token, fiatAmount, tokenNetwork });
        if (status !== 200) {
          const errMsg = data?.message || data?.data?.message || '';
          if (/invalid amount/i.test(errMsg) || status === 400) {
            return Response.json({ ok: false, error: 'This amount exceeds the maximum supported transaction size.', detail: data }, { status: 400 });
          }
          return Response.json({ ok: false, error: 'Quote unavailable', detail: data }, { status: 400 });
        }
        // Pricing: use the Quidax live rate directly (from the market ticker), not the quote.
        const liveRate = await getLiveRate(token, currency);
        if (!liveRate) return Response.json({ ok: false, error: 'Live rate unavailable' }, { status: 503 });
        const fa = parseFloat(fiatAmount);
        const swapxRate = liveRate + BUY_SPREAD;
        const cryptoAmount = fa / swapxRate;
        return Response.json({
          status: 'ok',
          message: 'Crypto currency amount retrieved',
          data: { to_amount: String(cryptoAmount), fee: null, live_rate: liveRate, swapx_rate: swapxRate },
        });
      }

      case 'sell-quote': {
        const token = (body.token || 'usdt').toLowerCase();
        const currency = (body.currency || 'ngn').toLowerCase();
        const tokenNetwork = body.network;
        const tokenAmount = body.tokenAmount;
        if (!tokenAmount || isNaN(parseFloat(tokenAmount))) return Response.json({ ok: false, error: 'Invalid amount' }, { status: 400 });
        if (!VALID_CURRENCIES.includes(currency)) return Response.json({ ok: false, error: 'Invalid currency' }, { status: 400 });
        if (!tokenNetwork) return Response.json({ ok: false, error: 'Network required' }, { status: 400 });
        // Call the Ramp quote endpoint for min/max validation only — the rate is NOT derived from it.
        const { status, data } = await client.getSellQuote({ token, currency, tokenAmount, tokenNetwork });
        if (status !== 200) {
          const errMsg = data?.message || data?.data?.message || '';
          if (/invalid amount/i.test(errMsg) || status === 400) {
            return Response.json({ ok: false, error: 'This amount exceeds the maximum supported transaction size.', detail: data }, { status: 400 });
          }
          return Response.json({ ok: false, error: 'Quote unavailable', detail: data }, { status: 400 });
        }
        // Pricing: use the Quidax live rate directly (from the market ticker), not the quote.
        const liveRate = await getLiveRate(token, currency);
        if (!liveRate) return Response.json({ ok: false, error: 'Live rate unavailable' }, { status: 503 });
        const ta = parseFloat(tokenAmount);
        const swapxRate = liveRate - SELL_SPREAD;
        const fiatAmount = ta * swapxRate;
        return Response.json({
          status: 'ok',
          message: 'Fiat currency amount retrieved',
          data: { to_amount: String(fiatAmount), fee: null, live_rate: liveRate, swapx_rate: swapxRate },
        });
      }

      // ── Buy initiation (on-ramp) ────────────────────────────────────────────
      case 'initiate-buy': {
        const fiatCurrency = (body.fiatCurrency || 'ngn').toLowerCase();
        const cryptoCurrency = (body.cryptoCurrency || 'usdt').toLowerCase();
        const network = body.network;
        const fiatAmount = parseFloat(body.fiatAmount);
        const walletAddress = body.walletAddress?.trim();
        const customer = body.customer || {};
        const paymentMethod = body.paymentMethod;

        if (!VALID_CURRENCIES.includes(fiatCurrency)) return Response.json({ ok: false, error: 'Invalid fiat currency' }, { status: 400 });
        if (!VALID_TOKENS.includes(cryptoCurrency)) return Response.json({ ok: false, error: 'Invalid token' }, { status: 400 });
        if (!network) return Response.json({ ok: false, error: 'Network required' }, { status: 400 });
        if (!fiatAmount || fiatAmount <= 0) return Response.json({ ok: false, error: 'Invalid amount' }, { status: 400 });
        if (!walletAddress) return Response.json({ ok: false, error: 'Wallet address required' }, { status: 400 });
        if (!customer.email) return Response.json({ ok: false, error: 'Email required' }, { status: 400 });

        const merchantReference = genReference();
        const { status, data } = await client.initiateOnRamp({
          fromCurrency: fiatCurrency,
          toCurrency: cryptoCurrency,
          fromAmount: fiatAmount,
          merchantReference,
          customer: { email: customer.email, first_name: customer.first_name || '', last_name: customer.last_name || '' },
          walletAddress: { address: walletAddress, network },
        });

        if (status !== 200) {
          await logError(base44, action, `HTTP ${status}`, { merchantReference, status, body: JSON.stringify(data).substring(0, 500) });
          return Response.json({ ok: false, error: data?.message || 'Failed to initiate transaction', detail: data }, { status: 502 });
        }

        const txn = extractTxn(data, 'buy');
        // Persist order
        try {
          await base44.asServiceRole.entities.QuidaxRampOrder.create({
            side: 'buy',
            merchant_reference: merchantReference,
            country: body.country,
            fiat_currency: fiatCurrency,
            crypto_currency: cryptoCurrency,
            network,
            fiat_amount: fiatAmount,
            crypto_amount: txn.cryptoAmount ? parseFloat(txn.cryptoAmount) : null,
            wallet_address: walletAddress,
            customer_email: customer.email,
            customer_name: [customer.first_name, customer.last_name].filter(Boolean).join(' '),
            payment_method: paymentMethod,
            ramp_status: txn.rampStatus,
            status: txn.status,
            payment_url: txn.paymentUrl,
            raw_response: JSON.stringify(data),
            last_synced: new Date().toISOString(),
          });
        } catch (e) {
          console.error('[QuidaxRamp] Failed to persist order:', e.message);
        }

        return Response.json({ ok: true, reference: merchantReference, ...txn, raw: data });
      }

      // ── Sell initiation (off-ramp) ──────────────────────────────────────────
      case 'initiate-sell': {
        const fiatCurrency = (body.fiatCurrency || 'ngn').toLowerCase();
        const cryptoCurrency = (body.cryptoCurrency || 'usdt').toLowerCase();
        const network = body.network;
        const cryptoAmount = parseFloat(body.cryptoAmount);
        const customer = body.customer || {};
        const bankCode = body.bankCode?.trim();
        const accountNumber = body.accountNumber?.trim();
        const bankName = body.bankName;

        if (!VALID_CURRENCIES.includes(fiatCurrency)) return Response.json({ ok: false, error: 'Invalid fiat currency' }, { status: 400 });
        if (!VALID_TOKENS.includes(cryptoCurrency)) return Response.json({ ok: false, error: 'Invalid token' }, { status: 400 });
        if (!network) return Response.json({ ok: false, error: 'Network required' }, { status: 400 });
        if (!cryptoAmount || cryptoAmount <= 0) return Response.json({ ok: false, error: 'Invalid amount' }, { status: 400 });
        if (!customer.email) return Response.json({ ok: false, error: 'Email required' }, { status: 400 });
        if (!bankCode || !accountNumber) return Response.json({ ok: false, error: 'Bank details required' }, { status: 400 });

        const merchantReference = genReference();
        const { status, data } = await client.initiateOffRamp({
          fromCurrency: cryptoCurrency,
          toCurrency: fiatCurrency,
          fromAmount: cryptoAmount,
          network,
          merchantReference,
          customer: { email: customer.email, first_name: customer.first_name || '', last_name: customer.last_name || '' },
        });

        if (status !== 200) {
          await logError(base44, action, `HTTP ${status}`, { merchantReference, status, body: JSON.stringify(data).substring(0, 500) });
          return Response.json({ ok: false, error: data?.message || 'Failed to initiate transaction', detail: data }, { status: 502 });
        }

        const txn = extractTxn(data, 'sell');

        // Add bank account for payout
        let bankResult = null;
        try {
          const bankRes = await client.addBankAccount({ merchantReference, bankCode, accountNumber });
          bankResult = bankRes.data;
          if (bankRes.status !== 200) {
            console.warn(`[QuidaxRamp] addBankAccount HTTP ${bankRes.status}:`, JSON.stringify(bankRes.data).substring(0, 300));
          }
        } catch (e) {
          console.error('[QuidaxRamp] addBankAccount error:', e.message);
        }

        // Persist order
        try {
          await base44.asServiceRole.entities.QuidaxRampOrder.create({
            side: 'sell',
            merchant_reference: merchantReference,
            country: body.country,
            fiat_currency: fiatCurrency,
            crypto_currency: cryptoCurrency,
            network,
            fiat_amount: txn.fiatAmount ? parseFloat(txn.fiatAmount) : null,
            crypto_amount: cryptoAmount,
            bank_code: bankCode,
            bank_name: bankName,
            account_number: accountNumber,
            customer_email: customer.email,
            customer_name: [customer.first_name, customer.last_name].filter(Boolean).join(' '),
            ramp_status: txn.rampStatus,
            status: txn.status,
            deposit_address: txn.depositAddress,
            raw_response: JSON.stringify({ initiate: data, bank: bankResult }),
            last_synced: new Date().toISOString(),
          });
        } catch (e) {
          console.error('[QuidaxRamp] Failed to persist order:', e.message);
        }

        return Response.json({ ok: true, reference: merchantReference, ...txn, bankResult, raw: data });
      }

      // ── Status tracking ──────────────────────────────────────────────────────
      case 'track-on-ramp': {
        const reference = body.reference;
        if (!reference) return Response.json({ ok: false, error: 'Reference required' }, { status: 400 });
        const { status, data } = await client.getOnRampTransaction({ reference });
        if (status !== 200) {
          await logError(base44, action, `HTTP ${status}`, { reference, status });
          return Response.json({ ok: false, error: 'Failed to fetch transaction', detail: data }, { status: 502 });
        }
        const txn = extractTxn(data, 'buy');
        // Update persisted order
        try {
          const orders = await base44.asServiceRole.entities.QuidaxRampOrder.filter({ merchant_reference: reference });
          if (orders.length) {
            await base44.asServiceRole.entities.QuidaxRampOrder.update(orders[0].id, {
              ramp_status: txn.rampStatus,
              status: txn.status,
              tx_hash: txn.txHash,
              last_synced: new Date().toISOString(),
              raw_response: JSON.stringify(data),
            });
          }
        } catch (e) { console.error('[QuidaxRamp] Failed to update order:', e.message); }
        return Response.json({ ok: true, reference, ...txn, raw: data });
      }

      case 'track-off-ramp': {
        const reference = body.reference;
        if (!reference) return Response.json({ ok: false, error: 'Reference required' }, { status: 400 });
        const { status, data } = await client.getOffRampTransaction({ reference });
        if (status !== 200) {
          await logError(base44, action, `HTTP ${status}`, { reference, status });
          return Response.json({ ok: false, error: 'Failed to fetch transaction', detail: data }, { status: 502 });
        }
        const txn = extractTxn(data, 'sell');
        try {
          const orders = await base44.asServiceRole.entities.QuidaxRampOrder.filter({ merchant_reference: reference });
          if (orders.length) {
            await base44.asServiceRole.entities.QuidaxRampOrder.update(orders[0].id, {
              ramp_status: txn.rampStatus,
              status: txn.status,
              tx_hash: txn.txHash,
              last_synced: new Date().toISOString(),
              raw_response: JSON.stringify(data),
            });
          }
        } catch (e) { console.error('[QuidaxRamp] Failed to update order:', e.message); }
        return Response.json({ ok: true, reference, ...txn, raw: data });
      }

      // ── Order history ────────────────────────────────────────────────────────
      case 'my-orders': {
        const email = body.email;
        if (!email) return Response.json({ ok: false, error: 'Email required' }, { status: 400 });
        try {
          const orders = await base44.asServiceRole.entities.QuidaxRampOrder.filter({ customer_email: email }, '-created_date', 50);
          return Response.json({ ok: true, data: orders || [] });
        } catch (e) {
          console.error('[QuidaxRamp] my-orders error:', e.message);
          return Response.json({ ok: true, data: [] });
        }
      }

      default:
        return Response.json({ ok: false, error: 'Unknown action', action }, { status: 404 });
    }

  } catch (err) {
    console.error('[QuidaxRamp] Unhandled error:', err.message);
    try { await logError(base44, 'unhandled', err.message, { stack: err.stack }); } catch {}
    return Response.json({ ok: false, error: err.message }, { status: 500 });
  }
});