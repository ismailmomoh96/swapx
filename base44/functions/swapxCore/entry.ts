/**
 * SwapX Core — Central Orchestration Engine
 *
 * Handles: unified order management, transaction status engine,
 * transaction history APIs, user dashboard APIs, session/auth context.
 *
 * Actions:
 *   createOrder       — create a unified internal order (wraps any provider)
 *   getOrder          — fetch single order with live status sync
 *   listMyOrders      — paginated user order history
 *   updateOrderStatus — internal status transition with history tracking
 *   getDashboardStats — user dashboard summary stats
 *   syncOrderStatus   — force-sync a single order's status from provider
 */

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

// ── Environment ───────────────────────────────────────────────────────────────
const SANDBOX = Deno.env.get('SWAPX_SANDBOX') === 'true';
const FF_API_KEY    = (Deno.env.get('FIXEDFLOAT_API_KEY')    || '').trim();
const FF_API_SECRET = (Deno.env.get('FIXEDFLOAT_API_SECRET') || '').trim();
const CN_API_KEY    = (Deno.env.get('CHANGENOW_API_KEY')      || '').trim();
const FF_BASE_URL   = 'https://ff.io/api/v2';
const CN_BASE_URL   = 'https://api.changenow.io/v2';

// ── Logging ───────────────────────────────────────────────────────────────────
async function logError(base44, { level = 'error', source, action, message, context, stack } = {}) {
  try {
    await base44.asServiceRole.entities.ErrorLog.create({
      level, source, action, message,
      context: context ? JSON.stringify(context) : null,
      stack: stack || null,
    });
  } catch (_) { /* never let logging break the main flow */ }
  console[level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log'](
    `[${source}][${action}] ${message}`, context || ''
  );
}

// ── Status Normalizer ─────────────────────────────────────────────────────────
const STATUS_MAP = {
  // FixedFloat
  NEW:       'AWAITING_DEPOSIT',
  PENDING:   'AWAITING_DEPOSIT',
  EXCHANGE:  'EXCHANGING',
  WITHDRAW:  'SENDING',
  DONE:      'DONE',
  EXPIRED:   'EXPIRED',
  EMERGENCY: 'FAILED',
  // ChangeNOW
  waiting:    'AWAITING_DEPOSIT',
  confirming: 'RECEIVED',
  exchanging: 'EXCHANGING',
  sending:    'SENDING',
  finished:   'DONE',
  failed:     'FAILED',
  refunded:   'REFUNDED',
  verifying:  'RECEIVED',
  // Generic
  COMPLETED:  'DONE',
  SUCCESS:    'DONE',
  FAILED:     'FAILED',
  CANCELLED:  'FAILED',
};

function normalizeStatus(rawStatus) {
  if (!rawStatus) return 'PENDING';
  return STATUS_MAP[rawStatus] || STATUS_MAP[rawStatus.toUpperCase()] || STATUS_MAP[rawStatus.toLowerCase()] || 'PENDING';
}

// ── Status History Helper ─────────────────────────────────────────────────────
function appendStatusHistory(existingJson, newStatus) {
  let history = [];
  try { history = JSON.parse(existingJson || '[]'); } catch (_) {}
  const last = history[history.length - 1];
  if (last?.status === newStatus) return existingJson; // no change
  history.push({ status: newStatus, timestamp: new Date().toISOString() });
  return JSON.stringify(history);
}

// ── Provider: FixedFloat ──────────────────────────────────────────────────────
async function signFF(bodyStr) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(FF_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(bodyStr));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function ffRequest(endpoint, bodyObj) {
  const bodyStr = JSON.stringify(bodyObj);
  const signature = await signFF(bodyStr);
  const res = await fetch(`${FF_BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8', 'x-api-key': FF_API_KEY, 'x-api-sign': signature },
    body: bodyStr,
  });
  return res.json();
}

async function ffGetOrderStatus(orderId, token) {
  return ffRequest('/order', { id: orderId, token });
}

// ── Provider: ChangeNOW ───────────────────────────────────────────────────────
async function cnGetOrderStatus(cnOrderId) {
  const res = await fetch(`${CN_BASE_URL}/exchanges/${cnOrderId}`, {
    headers: { 'x-changenow-api-key': CN_API_KEY },
  });
  return res.json();
}

// ── Live Status Sync by Provider ──────────────────────────────────────────────
async function syncFromProvider(order) {
  try {
    if (order.provider === 'fixedfloat' && order.provider_order_id && order.provider_token) {
      const data = await ffGetOrderStatus(order.provider_order_id, order.provider_token);
      if (data?.code === 0 && data?.data?.status) {
        return normalizeStatus(data.data.status);
      }
    }
    if (order.provider === 'changenow' && order.provider_order_id) {
      const data = await cnGetOrderStatus(order.provider_order_id);
      if (data?.status) {
        return normalizeStatus(data.status);
      }
    }
  } catch (e) {
    console.warn(`[swapxCore][syncFromProvider] ${order.provider} sync failed:`, e.message);
  }
  return null; // no update available
}

// ── IP Helpers ────────────────────────────────────────────────────────────────
function getClientIP(req) {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || req.headers.get('x-real-ip')
    || 'unknown';
}

// ── Main Handler ──────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const base44 = createClientFromRequest(req);
  let body = {};
  try { body = await req.json(); } catch (_) {}

  const { action } = body;

  // ── CREATE INTERNAL ORDER ─────────────────────────────────────────────────
  if (action === 'createOrder') {
    const {
      provider, order_type, provider_order_id, provider_token,
      from_currency, to_currency, from_amount, to_amount,
      deposit_address, deposit_memo, recipient_address,
      payout_bank_name, payout_account_number, payout_account_name,
      payment_url, exchange_rate, volume_usd, fee_usd, profit_usd,
      expires_at, ref_source, raw_provider_response,
    } = body.params || {};

    if (!provider || !order_type || !from_currency || !to_currency) {
      return Response.json({ error: 'provider, order_type, from_currency, to_currency required' }, { status: 400 });
    }

    const user = await base44.auth.me().catch(() => null);
    const ip_address = getClientIP(req);

    const initialStatus = order_type === 'sell' ? 'AWAITING_DEPOSIT'
      : order_type === 'buy' ? 'PENDING'
      : 'AWAITING_DEPOSIT';

    try {
      const record = await base44.asServiceRole.entities.InternalOrder.create({
        provider,
        order_type,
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
        payout_bank_name:        payout_bank_name        || null,
        payout_account_number:   payout_account_number   || null,
        payout_account_name:     payout_account_name     || null,
        payment_url:       payment_url       || null,
        status:            initialStatus,
        status_history:    JSON.stringify([{ status: initialStatus, timestamp: new Date().toISOString() }]),
        volume_usd:        volume_usd  ? parseFloat(volume_usd)  : null,
        fee_usd:           fee_usd     ? parseFloat(fee_usd)     : null,
        profit_usd:        profit_usd  ? parseFloat(profit_usd)  : null,
        ip_address,
        ref_source:        ref_source  || 'direct',
        raw_provider_response: raw_provider_response ? JSON.stringify(raw_provider_response) : null,
        retry_count:       0,
        last_synced:       new Date().toISOString(),
        expires_at:        expires_at  || null,
        sandbox:           SANDBOX,
      });
      return Response.json({ orderId: record.id, status: initialStatus, provider });
    } catch (err) {
      await logError(base44, { source: 'swapxCore', action: 'createOrder', message: err.message, context: { provider, from_currency, to_currency } });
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

    // Auth: only the owner or admin can view
    if (order.user_email !== 'guest' && order.user_email !== (user?.email) && user?.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Live sync from provider if not terminal
    const terminalStatuses = ['DONE', 'FAILED', 'EXPIRED', 'REFUNDED'];
    if (sync && !terminalStatuses.includes(order.status)) {
      const liveStatus = await syncFromProvider(order);
      if (liveStatus && liveStatus !== order.status) {
        const updatedHistory = appendStatusHistory(order.status_history, liveStatus);
        await base44.asServiceRole.entities.InternalOrder.update(order.id, {
          status: liveStatus,
          status_history: updatedHistory,
          last_synced: new Date().toISOString(),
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

    const { provider, order_type, status, limit = 20, skip = 0 } = body;
    const filter = { user_email: user.email };
    if (provider)    filter.provider    = provider;
    if (order_type)  filter.order_type  = order_type;
    if (status)      filter.status      = status;

    const orders = await base44.asServiceRole.entities.InternalOrder.filter(filter, '-created_date', limit);
    return Response.json({ orders, count: orders.length });
  }

  // ── UPDATE ORDER STATUS ───────────────────────────────────────────────────
  if (action === 'updateOrderStatus') {
    const { orderId, newStatus, webhookPayload } = body;
    if (!orderId || !newStatus) return Response.json({ error: 'orderId and newStatus required' }, { status: 400 });

    const orders = await base44.asServiceRole.entities.InternalOrder.filter({ id: orderId });
    if (!orders.length) return Response.json({ error: 'Order not found' }, { status: 404 });

    const order = orders[0];
    const updatedHistory = appendStatusHistory(order.status_history, newStatus);

    const updatePayload = {
      status: newStatus,
      status_history: updatedHistory,
      last_synced: new Date().toISOString(),
    };
    if (webhookPayload) updatePayload.webhook_payload = JSON.stringify(webhookPayload);

    await base44.asServiceRole.entities.InternalOrder.update(orderId, updatePayload);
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
        status: liveStatus,
        status_history: updatedHistory,
        last_synced: new Date().toISOString(),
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

    const stats = {
      total:     allOrders.length,
      done:      allOrders.filter(o => o.status === 'DONE').length,
      pending:   allOrders.filter(o => ['PENDING', 'AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING'].includes(o.status)).length,
      failed:    allOrders.filter(o => ['FAILED', 'EXPIRED'].includes(o.status)).length,
      volume_usd: allOrders.reduce((sum, o) => sum + (o.volume_usd || 0), 0),
      by_provider: {},
    };

    for (const o of allOrders) {
      if (!stats.by_provider[o.provider]) stats.by_provider[o.provider] = 0;
      stats.by_provider[o.provider]++;
    }

    return Response.json({ stats, recentOrders: allOrders.slice(0, 5) });
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});