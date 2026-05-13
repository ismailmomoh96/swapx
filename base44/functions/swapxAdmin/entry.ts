/**
 * SwapX Admin Dashboard APIs
 *
 * All endpoints require admin role.
 *
 * Actions:
 *   listOrders       — paginated order list with filters
 *   getOrderDetail   — full order detail + status history
 *   listErrorLogs    — error log viewer with filters
 *   resolveError     — mark an error log as resolved
 *   getAnalytics     — aggregated analytics (volume, counts, by provider)
 *   bulkSyncOrders   — force-sync all non-terminal orders
 *   updateOrderStatus — manual status override (admin)
 */

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const FF_BASE_URL   = 'https://ff.io/api/v2';
const CN_BASE_URL   = 'https://api.changenow.io/v2';
const FF_API_KEY    = (Deno.env.get('FIXEDFLOAT_API_KEY')    || '').trim();
const FF_API_SECRET = (Deno.env.get('FIXEDFLOAT_API_SECRET') || '').trim();
const CN_API_KEY    = (Deno.env.get('CHANGENOW_API_KEY')      || '').trim();

// ── Auth Guard ────────────────────────────────────────────────────────────────
async function requireAdmin(base44) {
  const user = await base44.auth.me().catch(() => null);
  if (!user || user.role !== 'admin') return null;
  return user;
}

// ── Provider Status Sync ──────────────────────────────────────────────────────
const STATUS_MAP = {
  NEW: 'AWAITING_DEPOSIT', PENDING: 'AWAITING_DEPOSIT',
  EXCHANGE: 'EXCHANGING', WITHDRAW: 'SENDING',
  DONE: 'DONE', EXPIRED: 'EXPIRED', EMERGENCY: 'FAILED',
  waiting: 'AWAITING_DEPOSIT', confirming: 'RECEIVED',
  exchanging: 'EXCHANGING', sending: 'SENDING',
  finished: 'DONE', failed: 'FAILED', refunded: 'REFUNDED',
};

function normalizeStatus(raw) {
  if (!raw) return null;
  return STATUS_MAP[raw] || STATUS_MAP[raw.toUpperCase()] || STATUS_MAP[raw.toLowerCase()] || null;
}

function appendHistory(existingJson, newStatus) {
  let h = [];
  try { h = JSON.parse(existingJson || '[]'); } catch (_) {}
  if (h[h.length - 1]?.status === newStatus) return existingJson;
  h.push({ status: newStatus, timestamp: new Date().toISOString() });
  return JSON.stringify(h);
}

async function signFF(bodyStr) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(FF_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(bodyStr));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function syncSingleOrder(base44, order) {
  try {
    let liveStatus = null;

    if (order.provider === 'fixedfloat' && order.provider_order_id) {
      const bodyStr = JSON.stringify({ id: order.provider_order_id, token: order.provider_token });
      const sig = await signFF(bodyStr);
      const res = await fetch(`${FF_BASE_URL}/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': FF_API_KEY, 'x-api-sign': sig },
        body: bodyStr,
      });
      const data = await res.json();
      if (data?.code === 0 && data?.data?.status) liveStatus = normalizeStatus(data.data.status);
    }

    if (order.provider === 'changenow' && order.provider_order_id) {
      const res = await fetch(`${CN_BASE_URL}/exchanges/${order.provider_order_id}`, {
        headers: { 'x-changenow-api-key': CN_API_KEY },
      });
      const data = await res.json();
      if (data?.status) liveStatus = normalizeStatus(data.status);
    }

    if (liveStatus && liveStatus !== order.status) {
      const updatedHistory = appendHistory(order.status_history, liveStatus);
      await base44.asServiceRole.entities.InternalOrder.update(order.id, {
        status: liveStatus,
        status_history: updatedHistory,
        last_synced: new Date().toISOString(),
      });
      return { updated: true, status: liveStatus };
    }
    return { updated: false, status: order.status };
  } catch (e) {
    console.warn(`[swapxAdmin] sync failed for ${order.id}:`, e.message);
    return { updated: false, error: e.message };
  }
}

// ── Analytics Aggregator ──────────────────────────────────────────────────────
function aggregateAnalytics(orders) {
  const now = Date.now();
  const day  = 86400000;
  const week = 7 * day;

  const result = {
    total_orders:     orders.length,
    total_volume_usd: 0,
    total_profit_usd: 0,
    by_status:        {},
    by_provider:      {},
    by_order_type:    {},
    last_24h:         0,
    last_7d:          0,
    top_pairs:        {},
    sandbox_count:    0,
    live_count:       0,
  };

  for (const o of orders) {
    result.total_volume_usd += o.volume_usd || 0;
    result.total_profit_usd += o.profit_usd || 0;

    result.by_status[o.status]         = (result.by_status[o.status]         || 0) + 1;
    result.by_provider[o.provider]     = (result.by_provider[o.provider]     || 0) + 1;
    result.by_order_type[o.order_type] = (result.by_order_type[o.order_type] || 0) + 1;

    const created = new Date(o.created_date).getTime();
    if (now - created < day)  result.last_24h++;
    if (now - created < week) result.last_7d++;

    const pair = `${o.from_currency}→${o.to_currency}`;
    result.top_pairs[pair] = (result.top_pairs[pair] || 0) + 1;

    if (o.sandbox) result.sandbox_count++;
    else           result.live_count++;
  }

  // Sort top pairs
  result.top_pairs = Object.entries(result.top_pairs)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .reduce((acc, [k, v]) => { acc[k] = v; return acc; }, {});

  result.total_volume_usd = Math.round(result.total_volume_usd * 100) / 100;
  result.total_profit_usd = Math.round(result.total_profit_usd * 100) / 100;

  return result;
}

// ── Main Handler ──────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });

  const base44 = createClientFromRequest(req);
  const admin = await requireAdmin(base44);
  if (!admin) return Response.json({ error: 'Forbidden: admin only' }, { status: 403 });

  let body = {};
  try { body = await req.json(); } catch (_) {}

  const { action } = body;

  // ── LIST ORDERS ───────────────────────────────────────────────────────────
  if (action === 'listOrders') {
    const { provider, order_type, status, user_email, sandbox, limit = 50 } = body;
    const filter = {};
    if (provider)    filter.provider    = provider;
    if (order_type)  filter.order_type  = order_type;
    if (status)      filter.status      = status;
    if (user_email)  filter.user_email  = user_email;
    if (sandbox !== undefined) filter.sandbox = sandbox;

    const orders = await base44.asServiceRole.entities.InternalOrder.filter(filter, '-created_date', limit);
    return Response.json({ orders, count: orders.length });
  }

  // ── GET ORDER DETAIL ──────────────────────────────────────────────────────
  if (action === 'getOrderDetail') {
    const { orderId } = body;
    if (!orderId) return Response.json({ error: 'orderId required' }, { status: 400 });

    const orders = await base44.asServiceRole.entities.InternalOrder.filter({ id: orderId });
    if (!orders.length) return Response.json({ error: 'Not found' }, { status: 404 });

    const order = orders[0];
    let parsedHistory = [];
    try { parsedHistory = JSON.parse(order.status_history || '[]'); } catch (_) {}

    return Response.json({ order: { ...order, status_history_parsed: parsedHistory } });
  }

  // ── MANUAL STATUS OVERRIDE ────────────────────────────────────────────────
  if (action === 'updateOrderStatus') {
    const { orderId, newStatus, reason } = body;
    if (!orderId || !newStatus) return Response.json({ error: 'orderId and newStatus required' }, { status: 400 });

    const orders = await base44.asServiceRole.entities.InternalOrder.filter({ id: orderId });
    if (!orders.length) return Response.json({ error: 'Not found' }, { status: 404 });

    const order = orders[0];
    const updatedHistory = appendHistory(order.status_history, newStatus);

    await base44.asServiceRole.entities.InternalOrder.update(orderId, {
      status: newStatus,
      status_history: updatedHistory,
      last_synced: new Date().toISOString(),
    });

    // Log the manual override
    await base44.asServiceRole.entities.ErrorLog.create({
      level: 'info', source: 'swapxAdmin', action: 'manualStatusOverride',
      message: `Admin ${admin.email} changed order ${orderId} → ${newStatus}. Reason: ${reason || 'not specified'}`,
      context: JSON.stringify({ orderId, oldStatus: order.status, newStatus }),
    });

    return Response.json({ success: true });
  }

  // ── LIST ERROR LOGS ───────────────────────────────────────────────────────
  if (action === 'listErrorLogs') {
    const { level, source, resolved, limit = 50 } = body;
    const filter = {};
    if (level)             filter.level    = level;
    if (source)            filter.source   = source;
    if (resolved !== undefined) filter.resolved = resolved;

    const logs = await base44.asServiceRole.entities.ErrorLog.filter(filter, '-created_date', limit);
    return Response.json({ logs, count: logs.length });
  }

  // ── RESOLVE ERROR LOG ─────────────────────────────────────────────────────
  if (action === 'resolveError') {
    const { logId } = body;
    if (!logId) return Response.json({ error: 'logId required' }, { status: 400 });
    await base44.asServiceRole.entities.ErrorLog.update(logId, { resolved: true });
    return Response.json({ success: true });
  }

  // ── GET ANALYTICS ─────────────────────────────────────────────────────────
  if (action === 'getAnalytics') {
    const { sandbox } = body;
    const filter = {};
    if (sandbox !== undefined) filter.sandbox = sandbox;

    const orders = await base44.asServiceRole.entities.InternalOrder.filter(filter, '-created_date', 1000);
    const analytics = aggregateAnalytics(orders);
    return Response.json({ analytics });
  }

  // ── BULK SYNC NON-TERMINAL ORDERS ─────────────────────────────────────────
  if (action === 'bulkSyncOrders') {
    const terminalStatuses = ['DONE', 'FAILED', 'EXPIRED', 'REFUNDED'];
    const allOrders = await base44.asServiceRole.entities.InternalOrder.filter({}, '-created_date', 200);
    const toSync = allOrders.filter(o => !terminalStatuses.includes(o.status));

    let updated = 0;
    let failed  = 0;
    for (const order of toSync) {
      const result = await syncSingleOrder(base44, order);
      if (result.updated) updated++;
      if (result.error)   failed++;
    }

    return Response.json({ synced: toSync.length, updated, failed });
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});