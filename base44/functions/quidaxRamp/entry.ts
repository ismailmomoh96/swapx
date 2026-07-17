/**
 * Quidax Ramp Backend Integration
 *
 * A secure server-side client for the Quidax Ramp (On/Off Ramp) API.
 * Authenticates with the Ramp API using the x-private-key header (secret key)
 * read from server secrets — keys are never exposed to the frontend.
 *
 * Routes:
 *   GET/POST  /api/ramp/payment-methods   → available Ramp payment methods
 *   GET/POST  /api/ramp/health            → service health check
 *
 * Secrets used (server-only):
 *   QUIDAX_RAMP_PUBLIC_KEY  — Ramp public key (included where applicable)
 *   QUIDAX_RAMP_SECRET_KEY  — Ramp private/secret key (x-private-key header)
 *
 * The existing Quidax Exchange API integration (`quidax` function) is untouched.
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const RAMP_BASE_URL = 'https://ramp-be.quidax.io/api/v1';
const VALID_SIDES = ['on_ramp', 'off_ramp'];

// Always read keys fresh from env (never cached at module level)
function getPublicKey() { return (Deno.env.get('QUIDAX_RAMP_PUBLIC_KEY') || '').trim(); }
function getSecretKey()  { return (Deno.env.get('QUIDAX_RAMP_SECRET_KEY')  || '').trim(); }

function maskKey(k) {
  if (!k) return '(empty)';
  if (k.length <= 10) return k.slice(0, 2) + '…';
  return k.slice(0, 6) + '…' + k.slice(-4);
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
    if (!secret) {
      throw new Error('QUIDAX_RAMP_SECRET_KEY is not configured');
    }
    this.secret = secret;
    this.publicKey = publicKey;
  }

  /** Authenticated headers for Ramp API requests. */
  authHeaders() {
    const h = {
      'accept': 'application/json',
      'x-private-key': this.secret,
    };
    if (this.publicKey) h['x-public-key'] = this.publicKey;
    return h;
  }

  /**
   * Retrieves available payment methods from the Quidax Ramp API.
   * @param {object} opts
   * @param {string} opts.currency  Fiat currency, e.g. "ngn" (default)
   * @param {string} opts.side      "on_ramp" (default) or "off_ramp"
   * @returns {Promise<{status: number, data: object}>}
   */
  async getPaymentMethods({ currency = 'ngn', side = 'on_ramp' } = {}) {
    const params = new URLSearchParams({ currency, side });
    const url = `${RAMP_BASE_URL}/merchants/payment_methods?${params.toString()}`;
    console.log(`[QuidaxRamp] GET ${url} (private-key=${maskKey(this.secret)})`);

    const start = Date.now();
    let res, text;
    try {
      res = await fetch(url, { method: 'GET', headers: this.authHeaders() });
      text = await res.text();
    } catch (err) {
      throw new Error(`Ramp API request failed: ${err.message}`);
    }

    const elapsed = Date.now() - start;
    let data;
    try { data = JSON.parse(text); }
    catch { data = { raw: text }; }

    console.log(`[QuidaxRamp] payment_methods → HTTP ${res.status} in ${elapsed}ms`);
    if (res.status !== 200) {
      console.warn(`[QuidaxRamp] Non-200 body: ${text.substring(0, 500)}`);
    }
    return { status: res.status, data };
  }
}

// ── Request routing ───────────────────────────────────────────────────────────

function normalizeRoute(path) {
  let r = (path || '').trim().replace(/^\/+/, '').replace(/\/+$/, '');
  // Allow callers to use either the full "/api/ramp/payment-methods" path,
  // a short "payment-methods" path, or an "action" style "paymentMethods".
  r = r.replace(/^api\/ramp\//i, '');
  if (r === 'paymentMethods') r = 'payment-methods';
  return r;
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  try {
    const url = new URL(req.url);

    // Parse body for POST; fall back to query params for GET.
    let body = {};
    if (req.method === 'POST' || req.method === 'PUT') {
      try { body = await req.json(); } catch { body = {}; }
    }

    // Route can come from the URL path, body.path, or body.action
    let rawPath = url.pathname;
    if (body.path)   rawPath = body.path;
    if (body.action) rawPath = body.action;

    const route = normalizeRoute(rawPath);

    console.log(`[QuidaxRamp] ${req.method} route="${route}"`);

    // ── Health check ─────────────────────────────────────────────────────────
    if (route === '' || route === 'health') {
      return Response.json({
        ok: true,
        service: 'quidax-ramp',
        version: '1.0',
        configured: !!getSecretKey(),
      });
    }

    // ── /api/ramp/payment-methods ────────────────────────────────────────────
    if (route === 'payment-methods') {
      const currency = (body.currency || url.searchParams.get('currency') || 'ngn').toLowerCase();
      const side = (body.side || url.searchParams.get('side') || 'on_ramp').toLowerCase();

      if (!VALID_SIDES.includes(side)) {
        const msg = `Invalid side "${side}". Must be one of: ${VALID_SIDES.join(', ')}`;
        console.warn(`[QuidaxRamp] ${msg}`);
        return Response.json({ error: msg }, { status: 400 });
      }

      // Initialise the secure client (fails fast if the secret is missing)
      let client;
      try {
        client = new RampClient();
      } catch (e) {
        console.error('[QuidaxRamp] Client init failed:', e.message);
        await logError(base44, 'payment-methods', e.message, { currency, side });
        return Response.json({ error: 'Ramp API is not configured' }, { status: 503 });
      }

      let result;
      try {
        result = await client.getPaymentMethods({ currency, side });
      } catch (err) {
        console.error(`[QuidaxRamp] payment_methods fetch error: ${err.message}`);
        await logError(base44, 'payment-methods', err.message, { currency, side });
        return Response.json({ error: 'Failed to reach Ramp API', detail: err.message }, { status: 502 });
      }

      const { status, data } = result;

      // 403 → invalid private key (auth problem)
      if (status === 403) {
        await logError(base44, 'payment-methods', 'Ramp API rejected credentials (403)', { currency, side, status });
        return Response.json({ error: 'Ramp API authentication failed' }, { status: 502 });
      }

      // 400 → bad request (invalid currency / side)
      if (status === 400) {
        return Response.json({ error: 'Invalid request to Ramp API', detail: data }, { status: 400 });
      }

      // Any other non-200 → upstream failure
      if (status !== 200) {
        await logError(base44, 'payment-methods', `Ramp API returned HTTP ${status}`, {
          currency, side, status, body: JSON.stringify(data).substring(0, 500),
        });
        return Response.json({ error: 'Failed to fetch payment methods', detail: data }, { status: 502 });
      }

      // Success — return the Ramp payload as JSON
      return Response.json(data, { status: 200 });
    }

    // ── Unknown route ───────────────────────────────────────────────────────
    return Response.json({ error: 'Not found', path: route }, { status: 404 });

  } catch (err) {
    console.error('[QuidaxRamp] Unhandled error:', err.message);
    try {
      await logError(base44, 'unhandled', err.message, { stack: err.stack });
    } catch {}
    return Response.json({ error: err.message }, { status: 500 });
  }
});