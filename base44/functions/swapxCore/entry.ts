/**
 * SwapX Core — Central Orchestration Engine
 * Unified order management, status engine, transaction history, dashboard APIs.
 *
 * Actions:
 *   createOrder       — create unified InternalOrder record
 *   getOrder          — fetch + live-sync single order
 *   listMyOrders      — paginated user order history
 *   updateOrderStatus — internal status transition
 *   syncOrderStatus   — force-sync single order from provider
 *   getDashboardStats — user dashboard stats
 */

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const SANDBOX       = Deno.env.get('SWAPX_SANDBOX') === 'true';
const FF_API_KEY    = (Deno.env.get('FIXEDFLOAT_API_KEY')    || '').trim();
const FF_API_SECRET = (Deno.env.get('FIXEDFLOAT_API_SECRET') || '').trim();
const CN_API_KEY    = (Deno.env.get('CHANGENOW_API_KEY')      || '').trim();
const TRANSFI_API_KEY = (Deno.env.get('TRANSFI_API_KEY') || '').trim();
const TRANSFI_SECRET  = (Deno.env.get('TRANSFI_SECRET')  || '').trim();
const TRANSFI_MID     = (Deno.env.get('TRANSFI_MID')     || '').trim();
const TRANSFI_BASE    = (Deno.env.get('TRANSFI_BASE_URL') || 'https://sandbox-api.transfi.com/v3').trim();
const QUIDAX_API_KEY  = (Deno.env.get('QUIDAX_API_KEY')  || '').trim();

const FF_BASE_URL = 'https://ff.io/api/v2';
const CN_BASE_URL = 'https://api.changenow.io/v2';
const QUIDAX_BASE = 'https://app.quidax.io/api/v1';

// ── Status Normalization ──────────────────────────────────────────────────────
const STATUS_MAP = {
  NEW: 'AWAITING_DEPOSIT', PENDING: 'AWAITING_DEPOSIT',
  EXCHANGE: 'EXCHANGING', WITHDRAW: 'SENDING',
  DONE: 'DONE', EXPIRED: 'EXPIRED', EMERGENCY: 'FAILED',
  waiting: 'AWAITING_DEPOSIT', confirming: 'RECEIVED',
  exchanging: 'EXCHANGING', sending: 'SENDING',
  finished: 'DONE', failed: 'FAILED', refunded: 'REFUNDED', verifying: 'RECEIVED',
  COMPLETED: 'DONE', SUCCESS: 'DONE', INITIATED: 'EXCHANGING',
  PROCESSING: 'EXCHANGING', FAILED: 'FAILED', CANCELLED: 'FAILED',
  pending: 'AWAITING_DEPOSIT', wait: 'AWAITING_DEPOSIT',
  processing: 'EXCHANGING', done: 'DONE', completed: 'DONE', cancelled: 'FAILED',
};

function normalizeStatus(raw) {
  if (!raw) return 'PENDING';
  return STATUS_MAP[raw] || STATUS_MAP[raw.toUpperCase()] || STATUS_MAP[raw.toLowerCase()] || 'PENDING';
}

function appendStatusHistory(existingJson, newStatus) {
  let h = [];
  try { h = JSON.parse(existingJson || '[]'); } catch (_) {}
  if (h[h.length - 1]?.status === newStatus) return existingJson;
  h.push({ status: newStatus, timestamp: new Date().toISOString() });
  return JSON.stringify(h);
}

async function safeJson(res) {
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: null }; }
}

// ── Provider Status Sync ──────────────────────────────────────────────────────
async function signFF(bodyStr) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(FF_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(bodyStr));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function syncFromProvider(order) {
  try {
    if (order.provider === 'fixedfloat' && order.provider_order_id) {
      const bodyStr = JSON.stringify({ id: order.provider_order_id, token: order.provider_token });
      const sig = await signFF(bodyStr);
      const res = await fetch(`${FF_BASE_URL}/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': FF_API_KEY, 'x-api-sign': sig },
        body: bodyStr,
      });
      const data = await res.json();
      if (data?.code === 0 && data?.data?.status) return normalizeStatus(data.data.status);
    }

    if (order.provider === 'changenow' && order.provider_order_id) {
      const res = await fetch(`${CN_BASE_URL}/exchanges/${order.provider_order_id}`, {
        headers: { 'x-changenow-api-key': CN_API_KEY },
      });
      const data = await res.json();
      if (data?.status) return normalizeStatus(data.status);
    }

    if (order.provider === 'transfi' && order.provider_order_id && !order.provider_order_id.startsWith('tf_intent_')) {
      const authHeader = 'Basic ' + btoa(`${TRANSFI_API_KEY}:${TRANSFI_SECRET}`);
      const { data } = await safeJson(await fetch(`${TRANSFI_BASE}/orders/${order.provider_order_id}`, {
        headers: { 'Authorization': authHeader, 'mid': TRANSFI_MID, 'Content-Type': 'application/json' },
      }));
      if (data?.status) return normalizeStatus(data.status);
    }

    if (order.provider === 'quidax' && order.provider_order_id && !order.provider_order_id.startsWith('qdx_')) {
      const { data } = await safeJson(await fetch(`${QUIDAX_BASE}/orders/${order.provider_order_id}`, {
        headers: { 'Authorization': `Bearer ${QUIDAX_API_KEY}`, 'Accept': 'application/json' },
      }));
      const raw_status = data?.data?.state || data?.state;
      if (raw_status) return normalizeStatus(raw_status);
    }
  } catch (e) {
    console.warn(`[swapxCore][syncFromProvider] ${order.provider} failed:`, e.message);
  }
  return null;
}

function getClientIP(req) {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || req.headers.get('x-real-ip') || 'unknown';
}

// ── Main Handler ──────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });

  const base44 = createClientFromRequest(req);
  let body = {};
  try { body = await req.json(); } catch (_) {}
  const { action } = body;

  // ── CREATE INTERNAL ORDER ─────────────────────────────────────────────────
  if (action === 'createOrder') {
    const {
      provider, order_type, provider_order_id, provider_token,
      from_currency, to_currency, from_amount, to_amount, exchange_rate,
      deposit_address, deposit_memo, recipient_address,
      payout_bank_name, payout_account_number, payout_account_name,
      payment_url, volume_usd, fee_usd, profit_usd,
      expires_at, ref_source, raw_provider_response,
    } = body.params || {};

    if (!provider || !order_type || !from_currency || !to_currency) {
      return Response.json({ error: 'provider, order_type, from_currency, to_currency required' }, { status: 400 });
    }

    const user = await base44.auth.me().catch(() => null);
    const initialStatus = order_type === 'sell' ? 'AWAITING_DEPOSIT' : order_type === 'buy' ? 'PENDING' : 'AWAITING_DEPOSIT';

    try {
      const record = await base44.asServiceRole.entities.InternalOrder.create({
        provider, order_type,
        provider_order_id: provider_order_id || null,
        provider_token:    provider_token    || null,
        user_email:        user?.email       || 'guest',
        from_currency:     (from_currency || '').toUpperCase(),
        to_currency:       (to_currency   || '').toUpperCase(),
        from_amount:       parseFloat(from_amount) || 0,
        to_amount:         parseFloat(to_amount)   || 0,
        exchange_rate:     exchange_rate ? parseFloat(exchange_rate) : null,
        deposit_address:   deposit_address   || null,
        deposit_memo:      deposit_memo      || null,
        recipient_address: recipient_address || null,
        payout_bank_name:       payout_bank_name       || null,
        payout_account_number:  payout_account_number  || null,
        payout_account_name:    payout_account_name    || null,
        payment_url:       payment_url       || null,
        status:            initialStatus,
        status_history:    JSON.stringify([{ status: initialStatus, timestamp: new Date().toISOString() }]),
        volume_usd:        volume_usd  ? parseFloat(volume_usd)  : null,
        fee_usd:           fee_usd     ? parseFloat(fee_usd)     : null,
        profit_usd:        profit_usd  ? parseFloat(profit_usd)  : null,
        ip_address:        getClientIP(req),
        ref_source:        ref_source  || 'direct',
        raw_provider_response: raw_provider_response ? JSON.stringify(raw_provider_response) : null,
        retry_count:       0,
        last_synced:       new Date().toISOString(),
        expires_at:        expires_at  || null,
        sandbox:           SANDBOX,
      });
      return Response.json({ orderId: record.id, status: initialStatus, provider });
    } catch (err) {
      await base44.asServiceRole.entities.ErrorLog.create({ level: 'error', source: 'swapxCore', action: 'createOrder', message: err.message, context: JSON.stringify({ provider }) }).catch(() => {});
      return Response.json({ error: err.message }, { status: 500 });
    }
  }

  // ── GET ORDER ─────────────────────────────────────────────────────────────
  if (action === 'getOrder') {
    const { orderId, sync = true } = body;
    if (!orderId) return Response.json({ error: 'orderId required' }, { status: 400 });
    const user = await base44.auth.me().catch(() => null);

    const orders = await base44.asServiceRole.entities.InternalOrder.filter({ id: orderId });
    if (!orders.length) return Response.json({ error: 'Order not found' }, { status: 404 });
    const order = orders[0];

    if (order.user_email !== 'guest' && order.user_email !== user?.email && user?.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const terminal = ['DONE', 'FAILED', 'EXPIRED', 'REFUNDED'];
    if (sync && !terminal.includes(order.status)) {
      const liveStatus = await syncFromProvider(order);
      if (liveStatus && liveStatus !== order.status) {
        const updatedHistory = appendStatusHistory(order.status_history, liveStatus);
        await base44.asServiceRole.entities.InternalOrder.update(order.id, {
          status: liveStatus, status_history: updatedHistory, last_synced: new Date().toISOString(),
        });
        order.status = liveStatus;
        order.status_history = updatedHistory;
      }
    }
    return Response.json({ order });
  }

  // ── LIST MY ORDERS ────────────────────────────────────────────────────────
  if (action === 'listMyOrders') {
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const email = user.email;
    const { limit = 100 } = body;

    // Fetch from all sources in parallel
    // InternalOrder: query by user_email AND by created_by (catches ChangeNOW orders
    // placed while logged in before the email-capture fix was deployed)
    const [internalByEmail, internalByCreatedBy, swapOrders, quidaxOrders, transfiOrders] = await Promise.all([
      base44.asServiceRole.entities.InternalOrder.filter({ user_email: email }, '-created_date', limit).catch(() => []),
      base44.asServiceRole.entities.InternalOrder.filter({ created_by: email }, '-created_date', limit).catch(() => []),
      // Legacy FixedFloat SwapOrders — matched by user_id (= user email)
      base44.asServiceRole.entities.SwapOrder.filter({ user_id: email }, '-created_date', 50).catch(() => []),
      // Quidax orders
      base44.asServiceRole.entities.QuidaxOrder.filter({ user_email: email }, '-created_date', 50).catch(() => []),
      // TransFi orders
      base44.asServiceRole.entities.TransfiOrder.filter({ user_email: email }, '-created_date', 50).catch(() => []),
    ]);

    // Merge InternalOrder results, deduplicate by id
    const internalOrderMap = new Map();
    for (const o of [...internalByEmail, ...internalByCreatedBy]) {
      internalOrderMap.set(o.id, o);
    }
    const internalOrders = Array.from(internalOrderMap.values());

    // Track internal order provider_order_ids to avoid duplication
    const internalProviderIds = new Set(internalOrders.map(o => o.provider_order_id).filter(Boolean));

    // Normalize legacy SwapOrders → unified shape (skip if already in InternalOrder)
    const normalizedSwap = swapOrders
      .filter(o => !internalProviderIds.has(o.order_id))
      .map(o => ({
        id: o.id,
        provider: 'fixedfloat',
        order_type: 'swap',
        provider_order_id: o.order_id,
        provider_token: o.token,
        from_currency: (o.from_currency || '').toUpperCase(),
        to_currency: (o.to_currency || '').toUpperCase(),
        from_amount: o.from_amount,
        to_amount: o.to_amount,
        deposit_address: o.deposit_address,
        recipient_address: o.recipient_address,
        status: normalizeStatus(o.status),
        created_date: o.created_date,
        last_synced: o.last_checked,
        _legacy: true,
      }));

    // Normalize QuidaxOrders → unified shape
    const normalizedQuidax = quidaxOrders.map(o => ({
      id: o.id,
      provider: 'quidax',
      order_type: o.order_type || 'buy',
      provider_order_id: o.quidax_order_id,
      from_currency: o.order_type === 'sell' ? (o.crypto_currency || '').toUpperCase() : (o.fiat_currency || 'NGN').toUpperCase(),
      to_currency: o.order_type === 'sell' ? (o.fiat_currency || 'NGN').toUpperCase() : (o.crypto_currency || '').toUpperCase(),
      from_amount: o.order_type === 'sell' ? o.crypto_amount : o.fiat_amount,
      to_amount: o.order_type === 'sell' ? o.estimated_fiat : o.estimated_crypto,
      deposit_address: o.deposit_address,
      recipient_address: o.wallet_address,
      status: normalizeStatus(o.status),
      created_date: o.created_date,
      last_synced: o.last_updated,
    }));

    // Normalize TransfiOrders → unified shape
    const normalizedTransfi = transfiOrders.map(o => ({
      id: o.id,
      provider: 'transfi',
      order_type: o.order_type || 'buy',
      provider_order_id: o.transfi_order_id,
      from_currency: o.order_type === 'sell' ? (o.crypto_currency || '').toUpperCase() : (o.fiat_currency || 'USD').toUpperCase(),
      to_currency: o.order_type === 'sell' ? (o.fiat_currency || 'USD').toUpperCase() : (o.crypto_currency || '').toUpperCase(),
      from_amount: o.order_type === 'sell' ? o.crypto_amount : o.fiat_amount,
      to_amount: null,
      deposit_address: o.deposit_address,
      payment_url: o.payment_url,
      status: normalizeStatus(o.status),
      created_date: o.created_date,
      last_synced: o.last_updated,
    }));

    // Merge all, sort newest first
    const all = [
      ...internalOrders,
      ...normalizedSwap,
      ...normalizedQuidax,
      ...normalizedTransfi,
    ].sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

    return Response.json({ orders: all, count: all.length });
  }

  // ── UPDATE ORDER STATUS ───────────────────────────────────────────────────
  if (action === 'updateOrderStatus') {
    const { orderId, newStatus, webhookPayload } = body;
    if (!orderId || !newStatus) return Response.json({ error: 'orderId and newStatus required' }, { status: 400 });

    const orders = await base44.asServiceRole.entities.InternalOrder.filter({ id: orderId });
    if (!orders.length) return Response.json({ error: 'Order not found' }, { status: 404 });

    const updatedHistory = appendStatusHistory(orders[0].status_history, newStatus);
    const update = { status: newStatus, status_history: updatedHistory, last_synced: new Date().toISOString() };
    if (webhookPayload) update.webhook_payload = JSON.stringify(webhookPayload);

    await base44.asServiceRole.entities.InternalOrder.update(orderId, update);
    return Response.json({ success: true, orderId, status: newStatus });
  }

  // ── SYNC ORDER STATUS ─────────────────────────────────────────────────────
  if (action === 'syncOrderStatus') {
    const { orderId } = body;
    if (!orderId) return Response.json({ error: 'orderId required' }, { status: 400 });

    const orders = await base44.asServiceRole.entities.InternalOrder.filter({ id: orderId });
    if (!orders.length) return Response.json({ error: 'Order not found' }, { status: 404 });
    const order = orders[0];

    const liveStatus = await syncFromProvider(order);
    if (liveStatus && liveStatus !== order.status) {
      const updatedHistory = appendStatusHistory(order.status_history, liveStatus);
      await base44.asServiceRole.entities.InternalOrder.update(order.id, {
        status: liveStatus, status_history: updatedHistory, last_synced: new Date().toISOString(),
      });
      return Response.json({ updated: true, status: liveStatus });
    }
    return Response.json({ updated: false, status: order.status });
  }

  // ── USER DASHBOARD STATS ──────────────────────────────────────────────────
  if (action === 'getDashboardStats') {
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const allOrders = await base44.asServiceRole.entities.InternalOrder.filter(
      { user_email: user.email }, '-created_date', 200
    );

    const active = ['PENDING', 'AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING'];
    const stats = {
      total:      allOrders.length,
      done:       allOrders.filter(o => o.status === 'DONE').length,
      pending:    allOrders.filter(o => active.includes(o.status)).length,
      failed:     allOrders.filter(o => ['FAILED', 'EXPIRED'].includes(o.status)).length,
      volume_usd: allOrders.reduce((s, o) => s + (o.volume_usd || 0), 0),
      by_provider: {},
      by_type: {},
    };

    for (const o of allOrders) {
      stats.by_provider[o.provider] = (stats.by_provider[o.provider] || 0) + 1;
      stats.by_type[o.order_type]   = (stats.by_type[o.order_type]   || 0) + 1;
    }

    return Response.json({ stats, recentOrders: allOrders.slice(0, 10) });
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});