/**
 * SwapX Unified Webhook Processing Engine
 *
 * Single endpoint that handles incoming webhooks from ALL providers.
 * Validates signatures, normalizes status, updates InternalOrder,
 * and logs all events for audit trail.
 *
 * Usage: POST /swapxWebhooks
 * Header: x-swapx-provider: fixedfloat | changenow | transfi | quidax
 *
 * Providers auto-detected from header or body shape if header is absent.
 */

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac }              from 'node:crypto';

const FF_API_SECRET      = (Deno.env.get('FIXEDFLOAT_API_SECRET') || '').trim();
const QUIDAX_WEBHOOK_SECRET = (Deno.env.get('QUIDAX_WEBHOOK_SECRET') || '').trim();
const TRANSFI_SECRET     = (Deno.env.get('TRANSFI_SECRET') || '').trim();

// ── Status Normalization (mirrors swapxCore) ──────────────────────────────────
const STATUS_MAP = {
  NEW: 'AWAITING_DEPOSIT', PENDING: 'AWAITING_DEPOSIT',
  EXCHANGE: 'EXCHANGING', WITHDRAW: 'SENDING',
  DONE: 'DONE', EXPIRED: 'EXPIRED', EMERGENCY: 'FAILED',
  waiting: 'AWAITING_DEPOSIT', confirming: 'RECEIVED',
  exchanging: 'EXCHANGING', sending: 'SENDING',
  finished: 'DONE', failed: 'FAILED', refunded: 'REFUNDED', verifying: 'RECEIVED',
  COMPLETED: 'DONE', SUCCESS: 'DONE', FAILED: 'FAILED', CANCELLED: 'FAILED',
  // Quidax
  processing: 'EXCHANGING', done: 'DONE', completed: 'DONE', cancelled: 'FAILED',
  wait: 'AWAITING_DEPOSIT',
};

function normalizeStatus(raw) {
  if (!raw) return 'PENDING';
  return STATUS_MAP[raw] || STATUS_MAP[raw.toUpperCase()] || STATUS_MAP[raw.toLowerCase()] || 'PENDING';
}

function appendHistory(existingJson, newStatus) {
  let h = [];
  try { h = JSON.parse(existingJson || '[]'); } catch (_) {}
  if (h[h.length - 1]?.status === newStatus) return existingJson;
  h.push({ status: newStatus, timestamp: new Date().toISOString() });
  return JSON.stringify(h);
}

// ── Signature Verification ────────────────────────────────────────────────────
function verifyHmacSha256(secret, rawBody, providedSig) {
  if (!secret || !providedSig) return true; // skip if no secret configured
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  return expected === providedSig;
}

// ── Provider Detection ────────────────────────────────────────────────────────
function detectProvider(req, body) {
  const header = req.headers.get('x-swapx-provider') || req.headers.get('x-provider');
  if (header) return header.toLowerCase();
  // Heuristic detection from body shape
  if (body?.from?.currency && body?.to?.currency && body?.token) return 'fixedfloat';
  if (body?.id && body?.status && body?.payinAddress !== undefined) return 'changenow';
  if (body?.orderId && body?.cryptoCurrency) return 'transfi';
  if (body?.market && body?.side !== undefined) return 'quidax';
  return 'unknown';
}

// ── Provider Parsers — extract normalised fields from raw webhook body ─────────
function parseFixedFloat(body) {
  const d = body?.data || body;
  return {
    provider_order_id: d.id || body.id,
    provider_token:    d.token || body.token,
    raw_status:        d.status || body.status,
    from_currency:     (d.from?.currency || '').toUpperCase(),
    to_currency:       (d.to?.currency   || '').toUpperCase(),
    from_amount:       parseFloat(d.from?.amount || 0),
    to_amount:         parseFloat(d.to?.amount   || 0),
  };
}

function parseChangeNow(body) {
  return {
    provider_order_id: body.id,
    raw_status:        body.status,
    from_currency:     (body.fromCurrency || '').toUpperCase(),
    to_currency:       (body.toCurrency   || '').toUpperCase(),
    from_amount:       parseFloat(body.amountFrom || 0),
    to_amount:         parseFloat(body.amountTo   || 0),
  };
}

function parseTransFi(body) {
  return {
    provider_order_id: body.orderId || body.transactionId,
    raw_status:        body.status,
    from_currency:     (body.fiatCurrency   || '').toUpperCase(),
    to_currency:       (body.cryptoCurrency || '').toUpperCase(),
    from_amount:       parseFloat(body.fiatAmount || 0),
    to_amount:         parseFloat(body.cryptoAmount || 0),
  };
}

function parseQuidax(body) {
  const d = body?.payload || body;
  return {
    provider_order_id: String(d.id || ''),
    raw_status:        d.state || d.status,
    from_currency:     (d.market || '').toUpperCase(),
    to_currency:       '',
    from_amount:       parseFloat(d.volume || 0),
    to_amount:         parseFloat(d.funds  || 0),
  };
}

// ── Main Handler ──────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  const rawBody = await req.text();
  let body = {};
  try { body = JSON.parse(rawBody); } catch (_) {}

  const base44 = createClientFromRequest(req);
  const provider = detectProvider(req, body);

  console.log(`[swapxWebhooks] Incoming webhook — provider: ${provider}`);

  // ── Signature Verification ────────────────────────────────────────────────
  if (provider === 'fixedfloat') {
    const sig = req.headers.get('x-api-sign') || '';
    if (FF_API_SECRET && sig) {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey('raw', enc.encode(FF_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
      const expected = Array.from(new Uint8Array(sigBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
      if (sig !== expected) {
        console.warn('[swapxWebhooks] FixedFloat signature mismatch');
        return Response.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }
  }

  if (provider === 'quidax') {
    const sig = req.headers.get('x-quidax-signature') || '';
    if (!verifyHmacSha256(QUIDAX_WEBHOOK_SECRET, rawBody, sig)) {
      console.warn('[swapxWebhooks] Quidax signature mismatch');
      return Response.json({ error: 'Invalid signature' }, { status: 401 });
    }
  }

  // ── Parse Provider Payload ────────────────────────────────────────────────
  let parsed = { provider_order_id: null, raw_status: null };
  if (provider === 'fixedfloat') parsed = parseFixedFloat(body);
  else if (provider === 'changenow') parsed = parseChangeNow(body);
  else if (provider === 'transfi') parsed = parseTransFi(body);
  else if (provider === 'quidax') parsed = parseQuidax(body);

  const normalizedStatus = normalizeStatus(parsed.raw_status);
  console.log(`[swapxWebhooks] provider_order_id=${parsed.provider_order_id} raw=${parsed.raw_status} → ${normalizedStatus}`);

  if (!parsed.provider_order_id) {
    console.warn('[swapxWebhooks] Could not extract provider_order_id from payload');
    return Response.json({ received: true, note: 'no order id extracted' });
  }

  // ── Find & Update InternalOrder ───────────────────────────────────────────
  try {
    const existing = await base44.asServiceRole.entities.InternalOrder.filter({
      provider_order_id: String(parsed.provider_order_id),
    });

    if (existing.length > 0) {
      const order = existing[0];
      if (order.status !== normalizedStatus) {
        const updatedHistory = appendHistory(order.status_history, normalizedStatus);
        await base44.asServiceRole.entities.InternalOrder.update(order.id, {
          status:          normalizedStatus,
          status_history:  updatedHistory,
          webhook_payload: rawBody,
          last_synced:     new Date().toISOString(),
        });
        console.log(`[swapxWebhooks] Updated order ${order.id} → ${normalizedStatus}`);
      } else {
        console.log(`[swapxWebhooks] No status change for order ${order.id} (already ${normalizedStatus})`);
      }
    } else {
      // No matching InternalOrder — log for manual review
      try {
        await base44.asServiceRole.entities.ErrorLog.create({
          level:   'warn',
          source:  'swapxWebhooks',
          action:  'webhook',
          message: `Webhook received for unknown order: ${parsed.provider_order_id}`,
          context: JSON.stringify({ provider, provider_order_id: parsed.provider_order_id, status: normalizedStatus }),
        });
      } catch (_) {}
    }
  } catch (err) {
    console.error('[swapxWebhooks] DB error:', err.message);
    try {
      await base44.asServiceRole.entities.ErrorLog.create({
        level: 'error', source: 'swapxWebhooks', action: 'webhook',
        message: err.message,
        context: JSON.stringify({ provider, provider_order_id: parsed.provider_order_id }),
      });
    } catch (_) {}
  }

  return Response.json({ received: true });
});