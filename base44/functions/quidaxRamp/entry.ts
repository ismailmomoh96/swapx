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
 *   initiate-sell      — POST initiate + add bank account + confirm (generates deposit address)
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

/**
 * Off-ramp (sell) status mapping — richer than the buy flow:
 *   awaiting_deposit → deposit_detected → confirming → sending → completed
 */
function normalizeOffRampStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (/success|complete|done|settled/.test(s)) return 'completed';
  if (/fail|reject|error|cancel/.test(s)) return 'failed';
  if (/expire|timeout/.test(s)) return 'expired';
  if (/payout|send/.test(s)) return 'sending';
  if (/confirm/.test(s)) return 'confirming';
  if (/detect/.test(s)) return 'deposit_detected';
  if (/process|execut|progress|in_progress/.test(s)) return 'confirming';
  if (/pending|await|wait/.test(s)) return 'awaiting_deposit';
  return 'awaiting_deposit';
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

    // ── Before the API call: log endpoint, HTTP method, request headers + payload (secrets masked) ──
    console.log(`[QuidaxRamp] → ${method} ${url}`);
    const maskedReqHeaders = { ...headers };
    if (maskedReqHeaders['x-private-key']) maskedReqHeaders['x-private-key'] = maskKey(maskedReqHeaders['x-private-key']);
    if (maskedReqHeaders['x-public-key']) maskedReqHeaders['x-public-key'] = maskKey(maskedReqHeaders['x-public-key']);
    console.log(`[QuidaxRamp] Request headers (secrets masked): ${JSON.stringify(maskedReqHeaders)}`);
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
  const isSell = side === 'sell';
  const depositObj = typeof d.deposit_address === 'object' ? d.deposit_address : null;
  const depositAddress = (depositObj?.address) || (typeof d.deposit_address === 'string' ? d.deposit_address : '') || d.wallet_address?.address || d.address || d.payment_address;
  return {
    reference: d.reference || d.merchant_reference || d.id,
    rampStatus: d.status || d.state,
    status: isSell ? normalizeOffRampStatus(d.status || d.state) : normalizeStatus(d.status || d.state),
    depositAddress,
    memo: depositObj?.memo || d.memo || d.tag || d.destination_tag || null,
    paymentUrl: d.payment_url || d.authorization_url || d.url,
    txHash: d.tx_hash || d.transaction_hash || d.hash,
    // Buy: from=fiat, to=crypto.  Sell: from=crypto, to=fiat.
    fiatAmount: isSell ? (d.to_amount || d.fiat_amount) : (d.fiat_amount || d.from_amount),
    cryptoAmount: isSell ? (d.from_amount || d.token_amount || d.crypto_amount) : (d.crypto_amount || d.to_amount || d.token_amount),
    fiatCurrency: isSell ? (d.to_currency || d.fiat_currency) : (d.fiat_currency || d.from_currency),
    cryptoCurrency: isSell ? (d.from_currency || d.token || d.crypto_currency) : (d.crypto_currency || d.to_currency || d.token),
    network: d.network || d.token_network,
    // Bank account details — populated by the confirm endpoint (buy) / payout (sell)
    accountName: d.account_name,
    accountNumber: d.account_number,
    bankName: d.bank_name,
    amount: d.amount,
    amountExpected: d.amount_expected,
    processorFee: d.processor_fee,
    vat: d.vat,
    fee: d.fee || d.blockchain_fee,
    createdAt: d.created_at || null,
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

// ── Capability discovery helpers (used by action: 'capabilities') ────────────
function _toList(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  if (Array.isArray(v.data)) return v.data;
  if (Array.isArray(v.items)) return v.items;
  if (v.data && typeof v.data === 'object') return Object.values(v.data);
  return [];
}
function normalizeFiats(v) {
  return _toList(v).map(x => {
    if (typeof x === 'string') return { code: x.toLowerCase(), source: 'live' };
    return { code: String(x.code || x.currency || x.iso || '').toLowerCase(), name: x.name || x.currency_name || '', source: 'live' };
  }).filter(x => x.code);
}
function normalizeCountries(v) {
  return _toList(v).map(x => {
    if (typeof x === 'string') return { code: x.toUpperCase(), source: 'live' };
    return { code: String(x.code || x.iso || x.country || x.id || '').toUpperCase(), name: x.name || x.country_name || '', source: 'live' };
  }).filter(x => x.code);
}
function normalizeAssets(v) {
  return _toList(v).map(x => {
    const code = String(x.code || x.symbol || x.ticker || x.currency || '').toLowerCase();
    const nets = x.networks || x.network || [];
    const networks = Array.isArray(nets)
      ? nets.map(n => typeof n === 'string' ? n : String(n.code || n.network || '')).filter(Boolean)
      : (nets ? [String(nets)] : []);
    return { code, name: x.name || '', networks, source: 'live' };
  }).filter(x => x.code);
}
function extractPaymentMethods(v) {
  return _toList(v).map(x => ({
    id: x.id || x.code || x.public_id || x.slug || '',
    name: x.name || x.label || x.title || '',
    type: x.type || x.channel || x.kind || '',
  })).filter(x => x.id || x.name);
}
function extractBanks(v) {
  return _toList(v).map(x => ({ code: x.code || x.public_id || '', name: x.name || '' })).filter(x => x.code || x.name);
}
function deriveFiatsFromPaymentMethods(v) {
  const set = new Set();
  for (const x of _toList(v)) {
    const c = String(x.currency || x.fiat_currency || x.code || '').toLowerCase();
    if (c && c.length <= 5) set.add(c);
  }
  return [...set].map(code => ({ code, source: 'payment_methods' }));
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

      // ── Capability discovery ────────────────────────────────────────────────
      // Fetches merchant capabilities directly from the Quidax Ramp API so the
      // Buy/Sell UI can be built from live data instead of hardcoded lists.
      // Probes candidate list-endpoints (full response logged, graceful fall-back
      // on 404), then aggregates the real dynamic endpoints: payment_methods
      // (per fiat × side) and banks (per country). The documented seed matrix is
      // used ONLY to enumerate dynamic endpoints when no list-endpoint exists.
      case 'capabilities': {
        const SEED_FIATS = ['ngn', 'ghs'];
        const SEED_COUNTRIES = ['NG', 'GH'];
        const SEED_ASSETS = [
          { code: 'usdt', networks: ['bep20', 'erc20', 'solana', 'trc20', 'celo'] },
          { code: 'usdc', networks: ['bep20', 'erc20', 'solana'] },
          { code: 'cngn', networks: ['bep20'] },
        ];
        const PROBE_PATHS = [
          '/merchants/supported_currencies',
          '/merchants/supported_countries',
          '/merchants/supported_tokens',
          '/merchants/supported_networks',
          '/merchants/capabilities',
        ];
        const probed = [];
        let liveFiats = null, liveCountries = null, liveAssets = null;

        for (const path of PROBE_PATHS) {
          try {
            const r = await client._request('GET', path);
            console.log(`[QuidaxRamp][capabilities] probe ${path} → HTTP ${r.status} body: ${(r.rawText || '').substring(0, 500)}`);
            probed.push({ path, status: r.status, body: r.data });
            if (r.status === 200 && r.data) {
              if (/countr/i.test(path)) liveCountries = r.data;
              else if (/currency|fiat/i.test(path)) liveFiats = r.data;
              else if (/token|crypto|asset/i.test(path)) liveAssets = r.data;
            }
          } catch (e) {
            console.log(`[QuidaxRamp][capabilities] probe ${path} error: ${e.message}`);
            probed.push({ path, error: e.message });
          }
        }

        // Fiats: live list-endpoint → param-less payment_methods → seed.
        let fiats = liveFiats ? normalizeFiats(liveFiats) : null;
        if (!fiats || !fiats.length) {
          try {
            const r = await client.getPaymentMethods({});
            console.log(`[QuidaxRamp][capabilities] payment_methods (no params) → HTTP ${r.status} body: ${(r.rawText || '').substring(0, 500)}`);
            if (r.status === 200 && r.data) fiats = deriveFiatsFromPaymentMethods(r.data);
          } catch (e) { console.log(`[QuidaxRamp][capabilities] payment_methods no-params error: ${e.message}`); }
        }
        if (!fiats || !fiats.length) fiats = SEED_FIATS.map(code => ({ code, source: 'seed' }));

        // Countries: live list-endpoint → seed.
        let countries = liveCountries ? normalizeCountries(liveCountries) : null;
        if (!countries || !countries.length) countries = SEED_COUNTRIES.map(code => ({ code, source: 'seed' }));

        // Payment rails: per (fiat × side) — fully dynamic.
        const paymentMethods = { on_ramp: {}, off_ramp: {} };
        for (const f of fiats) {
          for (const side of ['on_ramp', 'off_ramp']) {
            try {
              const r = await client.getPaymentMethods({ currency: f.code, side });
              if (r.status === 200 && r.data) {
                paymentMethods[side][f.code] = extractPaymentMethods(r.data);
              } else {
                console.log(`[QuidaxRamp][capabilities] payment_methods ${f.code}/${side} → HTTP ${r.status} body: ${(r.rawText || '').substring(0, 300)}`);
                paymentMethods[side][f.code] = [];
              }
            } catch (e) { paymentMethods[side][f.code] = []; }
          }
        }

        // Payout institutions: per country — fully dynamic.
        const banks = {};
        for (const c of countries) {
          try {
            const r = await client.getBanks({ country: c.code });
            if (r.status === 200 && r.data) banks[c.code] = extractBanks(r.data);
            else { console.log(`[QuidaxRamp][capabilities] banks ${c.code} → HTTP ${r.status} body: ${(r.rawText || '').substring(0, 300)}`); banks[c.code] = []; }
          } catch (e) { banks[c.code] = []; }
        }

        // Assets/networks: live list-endpoint → seed (Quidax Ramp has no list-endpoint today).
        const assets = liveAssets ? normalizeAssets(liveAssets) : SEED_ASSETS.map(a => ({ ...a, source: 'seed' }));

        return Response.json({
          ok: true,
          countries,
          fiats,
          assets,
          paymentMethods,
          banks,
          probedEndpoints: probed,
          source: (liveFiats || liveCountries || liveAssets) ? 'live' : 'seed+dynamic',
          fetchedAt: new Date().toISOString(),
        });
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

      // ── Sell initiation (off-ramp) ───────────────────────────────────────────
      // Real Quidax sequence:
      //   1) initiate  → creates the off-ramp transaction (pending)
      //   2) addBank   → attaches the customer's NGN payout bank account
      //   3) confirm   → generates the deposit address (+ memo/tag) the customer
      //                  sends crypto to; Quidax then monitors confirmations and
      //                  pays out to the bank automatically.
      // Bank details are required up front because the confirm step (which
      // produces the deposit address) rejects requests without a bank account.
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

        // 1) Initiate
        const initRes = await client.initiateOffRamp({
          fromCurrency: cryptoCurrency,
          toCurrency: fiatCurrency,
          fromAmount: cryptoAmount,
          network,
          merchantReference,
          customer: { email: customer.email, first_name: customer.first_name || '', last_name: customer.last_name || '' },
        });
        if (initRes.status !== 200) {
          const quidaxMsg = extractQuidaxMessage(initRes.data);
          await logError(base44, action, `initiate HTTP ${initRes.status}: ${quidaxMsg}`, { merchantReference, status: initRes.status, body: JSON.stringify(initRes.data).substring(0, 500) });
          return Response.json({ ok: false, error: quidaxMsg || 'Failed to initiate transaction', detail: initRes.data, httpStatus: initRes.status, stage: 'initiate-sell' }, { status: 502 });
        }
        const txn = extractTxn(initRes.data, 'sell');

        // 2) Attach bank account
        const bankRes = await client.addBankAccount({ merchantReference, bankCode, accountNumber });
        if (bankRes.status !== 200) {
          const quidaxMsg = extractQuidaxMessage(bankRes.data);
          await logError(base44, action, `addBankAccount HTTP ${bankRes.status}: ${quidaxMsg}`, { merchantReference, status: bankRes.status, body: JSON.stringify(bankRes.data).substring(0, 500) });
          return Response.json({ ok: false, error: quidaxMsg || 'Failed to add bank account', detail: bankRes.data, httpStatus: bankRes.status, stage: 'initiate-sell' }, { status: 502 });
        }

        // 3) Confirm → generates the deposit address (+ memo/tag)
        let confirmData = null;
        try {
          const confirmRes = await client.confirmOffRamp({ merchantReference });
          confirmData = confirmRes.data;
          if (confirmRes.status === 200) {
            const cTxn = extractTxn(confirmRes.data, 'sell');
            if (cTxn.depositAddress) txn.depositAddress = cTxn.depositAddress;
            if (cTxn.memo) txn.memo = cTxn.memo;
            if (cTxn.rampStatus) txn.rampStatus = cTxn.rampStatus;
            if (cTxn.status) txn.status = cTxn.status;
          } else {
            console.warn(`[QuidaxRamp] confirmOffRamp HTTP ${confirmRes.status}:`, JSON.stringify(confirmRes.data).substring(0, 300));
          }
        } catch (e) {
          console.error('[QuidaxRamp] confirmOffRamp error:', e.message);
        }

        // Persist order with deposit address + bank details.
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
            raw_response: JSON.stringify({ initiate: initRes.data, bank: bankRes.data, confirm: confirmData }),
            last_synced: new Date().toISOString(),
          });
        } catch (e) {
          console.error('[QuidaxRamp] Failed to persist order:', e.message);
        }

        return Response.json({ ok: true, reference: merchantReference, merchantReference, ...txn, bankName, bankCode, accountNumber, raw: { initiate: initRes.data, confirm: confirmData } });
      }

      // ── Status tracking ──────────────────────────────────────────────────────
      case 'track-on-ramp': {
        // The requery endpoint expects the merchant_reference (SWX-RAMP-…),
        // NOT the Quidax reference (TRX-…). Reject TRX- references explicitly
        // so a missing merchantReference surfaces a clear error instead of a 404.
        const reference = body.merchantReference || body.reference;
        console.log(`[QuidaxRamp] status poll: action=track-on-ramp side=buy merchant_reference=${reference} endpoint=GET /merchants/on_ramp_transaction/${reference}`);
        if (!reference) return Response.json({ ok: false, error: 'Reference required' }, { status: 400 });
        if (typeof reference === 'string' && reference.startsWith('TRX-')) {
          console.error(`[QuidaxRamp] status poll rejected: merchant_reference missing, got Quidax TRX- ref instead: ${reference}`);
          return Response.json({ ok: false, error: 'Merchant reference missing — cannot poll with Quidax transaction reference', stage: 'transaction status polling' }, { status: 400 });
        }
        const endpoint = `/merchants/on_ramp_transaction/${reference}`;
        const resp = await client.getOnRampTransaction({ reference });
        const status = resp.status;
        const data = resp.data;
        // ── Print the EXACT, unsanitized Quidax response body for this poll ──
        console.log(`[QuidaxRamp][track-on-ramp] EXACT Quidax response body (HTTP ${status}, unsanitized):\n${resp.rawText}`);
        if (status !== 200) {
          const quidaxMsg = extractQuidaxMessage(data);
          console.error(`[QuidaxRamp][track-on-ramp] Quidax returned an error. Exact error message: ${quidaxMsg || '(none)'}`);
          console.error(`[QuidaxRamp] transaction status polling failed: HTTP ${status}`, { stage: 'transaction status polling', endpoint, reference, response: data });
          await logError(base44, action, `HTTP ${status}: ${quidaxMsg}`, { stage: 'transaction status polling', reference, endpoint, status, body: JSON.stringify(data).substring(0, 500) });
          return Response.json({ ok: false, error: quidaxMsg || 'Failed to fetch transaction', detail: data, stage: 'transaction status polling', httpStatus: status }, { status: 502 });
        }
        const txn = extractTxn(data, 'buy');
        console.log(`[QuidaxRamp] status poll OK: action=track-on-ramp merchant_reference=${reference} http=${status} rampStatus=${txn.rampStatus} status=${txn.status}`);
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
        // The requery endpoint expects the merchant_reference (SWX-RAMP-…).
        const reference = body.merchantReference || body.reference;
        console.log(`[QuidaxRamp] status poll: action=track-off-ramp side=sell merchant_reference=${reference} endpoint=GET /merchants/off_ramp_transaction/${reference}`);
        if (!reference) return Response.json({ ok: false, error: 'Reference required' }, { status: 400 });
        if (typeof reference === 'string' && reference.startsWith('TRX-')) {
          console.error(`[QuidaxRamp] status poll rejected: merchant_reference missing, got Quidax TRX- ref instead: ${reference}`);
          return Response.json({ ok: false, error: 'Merchant reference missing — cannot poll with Quidax transaction reference', stage: 'transaction status polling' }, { status: 400 });
        }
        const endpoint = `/merchants/off_ramp_transaction/${reference}`;
        const resp = await client.getOffRampTransaction({ reference });
        const status = resp.status;
        const data = resp.data;
        // ── Print the EXACT, unsanitized Quidax response body for this poll ──
        console.log(`[QuidaxRamp][track-off-ramp] EXACT Quidax response body (HTTP ${status}, unsanitized):\n${resp.rawText}`);
        if (status !== 200) {
          const quidaxMsg = extractQuidaxMessage(data);
          console.error(`[QuidaxRamp][track-off-ramp] Quidax returned an error. Exact error message: ${quidaxMsg || '(none)'}`);
          console.error(`[QuidaxRamp] transaction status polling failed: HTTP ${status}`, { stage: 'transaction status polling', endpoint, reference, response: data });
          await logError(base44, action, `HTTP ${status}: ${quidaxMsg}`, { stage: 'transaction status polling', reference, endpoint, status, body: JSON.stringify(data).substring(0, 500) });
          return Response.json({ ok: false, error: quidaxMsg || 'Failed to fetch transaction', detail: data, stage: 'transaction status polling', httpStatus: status }, { status: 502 });
        }
        const txn = extractTxn(data, 'sell');
        console.log(`[QuidaxRamp] status poll OK: action=track-off-ramp merchant_reference=${reference} http=${status} rampStatus=${txn.rampStatus} status=${txn.status}`);

        // The requery response may omit the deposit address / memo / bank
        // details / fees — merge them back from the persisted order.
        let stored = {};
        let bankDetails = {};
        let depositMemo = txn.memo || null;
        let payoutAmount = txn.fiatAmount;
        let fees = txn.fee;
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
            stored = (() => { try { return JSON.parse(order.raw_response || '{}'); } catch { return {}; } })();
            const initData = stored.initiate?.data || stored.initiate || {};
            const initTxn = extractTxn({ data: initData }, 'sell');
            if (!txn.depositAddress && initTxn.depositAddress) txn.depositAddress = initTxn.depositAddress;
            if (!depositMemo && initTxn.memo) depositMemo = initTxn.memo;
            if (initTxn.reference && initTxn.reference !== reference) quidaxRef = initTxn.reference;
            if (!payoutAmount && initTxn.fiatAmount) payoutAmount = initTxn.fiatAmount;
            if (!fees && initTxn.fee) fees = initTxn.fee;
            bankDetails = {
              bankName: order.bank_name,
              bankCode: order.bank_code,
              accountNumber: order.account_number,
            };
          }
        } catch (e) { console.error('[QuidaxRamp] Failed to update order:', e.message); }

        return Response.json({
          ok: true,
          merchantReference: reference,
          ...txn,
          depositAddress: txn.depositAddress,
          memo: depositMemo,
          fiatAmount: payoutAmount,
          fee: fees,
          bankName: bankDetails.bankName,
          bankCode: bankDetails.bankCode,
          accountNumber: bankDetails.accountNumber,
          reference: quidaxRef,
          raw: data,
        });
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