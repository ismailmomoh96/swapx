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
const VALID_SIDES = ['on_ramp', 'off_ramp'];
const VALID_CURRENCIES = ['ngn', 'ghs'];
const VALID_TOKENS = ['usdt', 'usdc'];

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

  /** Redact any field that looks like a secret before logging request payloads. */
  _maskSecrets(obj) {
    if (obj == null || typeof obj !== 'object') return obj;
    const REDACT = /private_?key|secret|password|authorization/i;
    const walk = (v) => {
      if (Array.isArray(v)) return v.map(walk);
      if (v && typeof v === 'object') {
        const out = {};
        for (const [k, val] of Object.entries(v)) {
          if (REDACT.test(k)) out[k] = '[REDACTED]';
          else out[k] = walk(val);
        }
        return out;
      }
      return v;
    };
    return walk(obj);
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

    // ── Before the API call: log endpoint, HTTP method, request payload (secrets masked) ──
    console.log(`[QuidaxRamp] → ${method} ${url}`);
    if (body != null) {
      console.log(`[QuidaxRamp] Request payload (secrets masked): ${JSON.stringify(this._maskSecrets(body))}`);
    }

    const start = Date.now();
    let res, text;
    try {
      res = await fetch(url, opts);
      text = await res.text();
    } catch (err) {
      console.error(`[QuidaxRamp] ✗ Network error: ${err.message}`);
      console.error(`[QuidaxRamp] Network error stack:`, err.stack);
      throw new Error(`Ramp API request failed: ${err.message}`);
    }
    const elapsed = Date.now() - start;

    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }

    // ── After the response: log HTTP status, response body, response headers ──
    const respHeaders = {};
    try { res.headers.forEach((v, k) => { respHeaders[k] = v; }); } catch {}
    console.log(`[QuidaxRamp] ← HTTP ${res.status} in ${elapsed}ms`);
    console.log(`[QuidaxRamp] Response headers: ${JSON.stringify(respHeaders)}`);
    console.log(`[QuidaxRamp] Response body: ${text}`);

    return { status: res.status, data, headers: respHeaders, rawText: text };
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

  confirmOnRamp({ merchantReference }) {
    return this._request('POST', `/merchants/custodial/on_ramp_transactions/${merchantReference}/confirm`);
  }

  confirmOffRamp({ merchantReference }) {
    return this._request('POST', `/merchants/custodial/off_ramp_transactions/${merchantReference}/confirm`);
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
    // Bank account details — populated by the confirm endpoint
    accountName: d.account_name,
    accountNumber: d.account_number,
    bankName: d.bank_name,
    amount: d.amount,
    amountExpected: d.amount_expected,
    processorFee: d.processor_fee,
    vat: d.vat,
  };
}

/**
 * Extract the most specific human-readable message from a raw Quidax error
 * response. Never returns a generic placeholder — falls back to the stringified
 * raw response so the real error is always visible.
 */
function extractQuidaxMessage(data) {
  if (data == null) return '';
  if (typeof data === 'string') return data;
  const direct = data.message || data.error || data.description || data.msg;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  if (Array.isArray(data.errors) && data.errors.length) {
    const first = data.errors[0];
    if (typeof first === 'string') return first;
    if (first && typeof first === 'object') {
      return first.message || first.error || first.description || JSON.stringify(first);
    }
  }
  if (data.errors && typeof data.errors === 'object') {
    try { return JSON.stringify(data.errors); } catch {}
  }
  try { return JSON.stringify(data); } catch { return String(data); }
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
        const { status, data } = await client.getBuyQuote({ currency, token, fiatAmount, tokenNetwork });
        if (status !== 200) return Response.json({ ok: false, error: 'Quote unavailable', detail: data }, { status: 400 });
        return Response.json(data);
      }

      case 'sell-quote': {
        const token = (body.token || 'usdt').toLowerCase();
        const currency = (body.currency || 'ngn').toLowerCase();
        const tokenNetwork = body.network;
        const tokenAmount = body.tokenAmount;
        if (!tokenAmount || isNaN(parseFloat(tokenAmount))) return Response.json({ ok: false, error: 'Invalid amount' }, { status: 400 });
        if (!VALID_CURRENCIES.includes(currency)) return Response.json({ ok: false, error: 'Invalid currency' }, { status: 400 });
        if (!tokenNetwork) return Response.json({ ok: false, error: 'Network required' }, { status: 400 });
        const { status, data } = await client.getSellQuote({ token, currency, tokenAmount, tokenNetwork });
        if (status !== 200) return Response.json({ ok: false, error: 'Quote unavailable', detail: data }, { status: 400 });
        return Response.json(data);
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
          const quidaxMsg = extractQuidaxMessage(data);
          await logError(base44, action, `HTTP ${status}: ${quidaxMsg}`, { merchantReference, status, body: JSON.stringify(data).substring(0, 500) });
          return Response.json({ ok: false, error: quidaxMsg || 'Quidax request failed', detail: data, httpStatus: status, stage: 'initiate-buy' }, { status: 502 });
        }

        const txn = extractTxn(data, 'buy');

        // Step 2: confirm the on-ramp transaction to generate the dynamic bank
        // account the customer must pay into. The bank details (account_name,
        // account_number, bank_name, amount) are ONLY returned by this call.
        let confirmData = null;
        let bankDetails = {};
        try {
          const confirmRes = await client.confirmOnRamp({ merchantReference });
          if (confirmRes.status === 200) {
            confirmData = confirmRes.data;
            const cd = confirmRes.data?.data || confirmRes.data || {};
            bankDetails = {
              accountName: cd.account_name,
              accountNumber: cd.account_number,
              bankName: cd.bank_name,
              amount: cd.amount,
              amountExpected: cd.amount_expected,
              processorFee: cd.processor_fee,
              vat: cd.vat,
            };
          } else {
            console.warn(`[QuidaxRamp] confirm HTTP ${confirmRes.status}:`, JSON.stringify(confirmRes.data).substring(0, 300));
          }
        } catch (e) {
          console.error('[QuidaxRamp] confirmOnRamp error:', e.message);
        }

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
            bank_name: bankDetails.bankName,
            account_number: bankDetails.accountNumber,
            raw_response: JSON.stringify({ initiate: data, confirm: confirmData }),
            last_synced: new Date().toISOString(),
          });
        } catch (e) {
          console.error('[QuidaxRamp] Failed to persist order:', e.message);
        }

        return Response.json({ ok: true, reference: merchantReference, merchantReference, ...txn, ...bankDetails, raw: { initiate: data, confirm: confirmData } });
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
        // The requery endpoint expects the merchant_reference (SWX-RAMP-…),
        // NOT the Quidax reference (TRX-…).
        const reference = body.merchantReference || body.reference;
        if (!reference) return Response.json({ ok: false, error: 'Reference required' }, { status: 400 });
        const endpoint = `/merchants/on_ramp_transaction/${reference}`;
        const { status, data } = await client.getOnRampTransaction({ reference });
        if (status !== 200) {
          const quidaxMsg = extractQuidaxMessage(data);
          console.error(`[QuidaxRamp] transaction status polling failed: HTTP ${status}`, { stage: 'transaction status polling', endpoint, reference, response: data });
          await logError(base44, action, `HTTP ${status}: ${quidaxMsg}`, { stage: 'transaction status polling', reference, endpoint, status, body: JSON.stringify(data).substring(0, 500) });
          return Response.json({ ok: false, error: quidaxMsg || 'Failed to fetch transaction', detail: data, stage: 'transaction status polling', httpStatus: status }, { status: 502 });
        }
        const txn = extractTxn(data, 'buy');
        // The requery response does NOT include bank details; merge them back
        // from the persisted order (stored at initiate time from the confirm call).
        let bankDetails = {};
        let quidaxRef = txn.reference;
        try {
          const orders = await base44.asServiceRole.entities.QuidaxRampOrder.filter({ merchant_reference: reference });
          if (orders.length) {
            const order = orders[0];
            await base44.asServiceRole.entities.QuidaxRampOrder.update(order.id, {
              ramp_status: txn.rampStatus,
              status: txn.status,
              tx_hash: txn.txHash,
              last_synced: new Date().toISOString(),
            });
            const stored = JSON.parse(order.raw_response || '{}');
            const confirmData = stored.confirm?.data || stored.confirm || {};
            const initData = stored.initiate?.data || stored.data || stored.initiate || {};
            bankDetails = {
              accountName: confirmData.account_name,
              accountNumber: confirmData.account_number,
              bankName: confirmData.bank_name,
              amount: confirmData.amount,
              amountExpected: confirmData.amount_expected,
              processorFee: confirmData.processor_fee,
              vat: confirmData.vat,
            };
            if (initData.reference) quidaxRef = initData.reference;
          }
        } catch (e) { console.error('[QuidaxRamp] Failed to update order:', e.message); }
        return Response.json({ ok: true, merchantReference: reference, ...txn, ...bankDetails, reference: quidaxRef, raw: data });
      }

      case 'track-off-ramp': {
        const reference = body.reference;
        if (!reference) return Response.json({ ok: false, error: 'Reference required' }, { status: 400 });
        const endpoint = `/merchants/off_ramp_transaction/${reference}`;
        const { status, data } = await client.getOffRampTransaction({ reference });
        if (status !== 200) {
          const quidaxMsg = extractQuidaxMessage(data);
          console.error(`[QuidaxRamp] transaction status polling failed: HTTP ${status}`, { stage: 'transaction status polling', endpoint, reference, response: data });
          await logError(base44, action, `HTTP ${status}: ${quidaxMsg}`, { stage: 'transaction status polling', reference, endpoint, status, body: JSON.stringify(data).substring(0, 500) });
          return Response.json({ ok: false, error: quidaxMsg || 'Failed to fetch transaction', detail: data, stage: 'transaction status polling', httpStatus: status }, { status: 502 });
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
    console.error('[QuidaxRamp] Unhandled exception:', err.message);
    console.error('[QuidaxRamp] Exception stack (with line numbers):', err.stack);
    try { await logError(base44, 'unhandled', err.message, { stack: err.stack }); } catch {}
    return Response.json({ ok: false, error: err.message, stage: 'unhandled' }, { status: 500 });
  }
});