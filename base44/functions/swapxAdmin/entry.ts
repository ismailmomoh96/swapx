/**
 * SwapX Admin Dashboard APIs — admin role required on all endpoints.
 *
 * Actions:
 *   listOrders        — paginated InternalOrder list with filters
 *   getOrderDetail    — full order + parsed status history
 *   updateOrderStatus — manual override with audit log
 *   listErrorLogs     — error log viewer
 *   resolveError      — mark error as resolved
 *   getAnalytics      — aggregated metrics across all providers
 *   bulkSyncOrders    — force-sync all non-terminal orders
 *   getProviderHealth — per-provider order health summary
 */

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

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

async function requireAdmin(base44) {
  const user = await base44.auth.me().catch(() => null);
  return (!user || user.role !== 'admin') ? null : user;
}

async function safeJson(res) {
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: null }; }
}

// ── Status Normalization ──────────────────────────────────────────────────────
const STATUS_MAP = {
  // FixedFloat uppercase statuses (from status.order field)
  NEW: 'AWAITING_DEPOSIT', PENDING: 'AWAITING_DEPOSIT',
  EXCHANGE: 'EXCHANGING', WITHDRAW: 'SENDING',
  DONE: 'DONE', EXPIRED: 'EXPIRED', EMERGENCY: 'FAILED',
  // FixedFloat lowercase variants
  waiting: 'AWAITING_DEPOSIT', confirming: 'RECEIVED',
  exchanging: 'EXCHANGING', sending: 'SENDING',
  finished: 'DONE', failed: 'FAILED', refunded: 'REFUNDED',
  // ChangeNOW
  COMPLETED: 'DONE', SUCCESS: 'DONE', INITIATED: 'EXCHANGING',
  PROCESSING: 'EXCHANGING', FAILED: 'FAILED', CANCELLED: 'FAILED',
  pending: 'AWAITING_DEPOSIT', done: 'DONE', completed: 'DONE', cancelled: 'FAILED',
};

// Statuses that must never be overwritten by a sync
const TERMINAL_STATUSES = new Set(['DONE', 'FAILED', 'EXPIRED', 'REFUNDED']);

function normalizeStatus(raw) {
  if (!raw) return null;
  // Try exact match first, then upper, then lower
  return STATUS_MAP[raw] ?? STATUS_MAP[raw.toUpperCase()] ?? STATUS_MAP[raw.toLowerCase()] ?? null;
}

function appendHistory(existingJson, newStatus) {
  let h = [];
  try { h = JSON.parse(existingJson || '[]'); } catch (_) {}
  if (h[h.length - 1]?.status === newStatus) return existingJson;
  h.push({ status: newStatus, timestamp: new Date().toISOString() });
  return JSON.stringify(h);
}

// ── Provider-specific sync ────────────────────────────────────────────────────
async function signFF(bodyStr) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(FF_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(bodyStr));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function syncSingleOrder(base44, order) {
  try {
    let liveStatus = null;
    let rawStatus = null;

    if (order.provider === 'fixedfloat' && order.provider_order_id) {
      const bodyStr = JSON.stringify({ id: order.provider_order_id, token: order.provider_token });
      const sig = await signFF(bodyStr);
      const { data } = await safeJson(await fetch(`${FF_BASE_URL}/order`, {
        method: 'POST', body: bodyStr,
        headers: { 'Content-Type': 'application/json', 'X-API-KEY': FF_API_KEY, 'X-API-SIGN': sig },
      }));
      if (data?.code === 0) {
        // FF returns status as an object: { order: "DONE", payment: "..." }
        rawStatus = data.data?.status?.order ?? data.data?.status;
        liveStatus = normalizeStatus(rawStatus);
        console.log(`[swapxAdmin] FF raw status for ${order.provider_order_id}: ${JSON.stringify(data.data?.status)} → normalized: ${liveStatus}`);
      }
    }

    if (order.provider === 'changenow' && order.provider_order_id) {
      const { data } = await safeJson(await fetch(`${CN_BASE_URL}/exchanges/${order.provider_order_id}`, {
        headers: { 'x-changenow-api-key': CN_API_KEY },
      }));
      if (data?.status) { rawStatus = data.status; liveStatus = normalizeStatus(rawStatus); }
    }

    if (order.provider === 'transfi' && order.provider_order_id && !order.provider_order_id.startsWith('tf_intent_')) {
      const authHeader = 'Basic ' + btoa(`${TRANSFI_API_KEY}:${TRANSFI_SECRET}`);
      const { data } = await safeJson(await fetch(`${TRANSFI_BASE}/orders/${order.provider_order_id}`, {
        headers: { 'Authorization': authHeader, 'mid': TRANSFI_MID },
      }));
      if (data?.status) { rawStatus = data.status; liveStatus = normalizeStatus(rawStatus); }
    }

    if (order.provider === 'quidax' && order.provider_order_id && !order.provider_order_id.startsWith('qdx_')) {
      const { data } = await safeJson(await fetch(`${QUIDAX_BASE}/orders/${order.provider_order_id}`, {
        headers: { 'Authorization': `Bearer ${QUIDAX_API_KEY}`, 'Accept': 'application/json' },
      }));
      rawStatus = data?.data?.state || data?.state;
      if (rawStatus) liveStatus = normalizeStatus(rawStatus);
    }

    // Never overwrite a terminal status
    if (liveStatus && TERMINAL_STATUSES.has(order.status) && liveStatus !== order.status) {
      console.log(`[swapxAdmin] Skipping update for ${order.provider_order_id}: already terminal (${order.status})`);
      return { updated: false, status: order.status };
    }

    if (liveStatus && liveStatus !== order.status) {
      const updatedHistory = appendHistory(order.status_history, liveStatus);
      await base44.asServiceRole.entities.InternalOrder.update(order.id, {
        status: liveStatus, status_history: updatedHistory, last_synced: new Date().toISOString(),
      });
      console.log(`[swapxAdmin] Updated ${order.provider_order_id}: ${order.status} → ${liveStatus} (raw: ${rawStatus}) @ ${new Date().toISOString()} [${order.provider}]`);
      return { updated: true, oldStatus: order.status, status: liveStatus };
    }
    return { updated: false, status: order.status };
  } catch (e) {
    console.warn(`[swapxAdmin] sync failed for ${order.provider_order_id || order.id}:`, e.message);
    return { updated: false, error: e.message };
  }
}

// ── Analytics Aggregator ──────────────────────────────────────────────────────
function aggregateAnalytics(orders) {
  const now = Date.now();
  const day = 86400000;
  const result = {
    total_orders: orders.length,
    total_volume_usd: 0, total_profit_usd: 0,
    by_status: {}, by_provider: {}, by_order_type: {},
    last_24h: 0, last_7d: 0, top_pairs: {},
    sandbox_count: 0, live_count: 0,
    provider_health: {},
  };

  for (const o of orders) {
    result.total_volume_usd += o.volume_usd || 0;
    result.total_profit_usd += o.profit_usd || 0;
    result.by_status[o.status]         = (result.by_status[o.status]         || 0) + 1;
    result.by_provider[o.provider]     = (result.by_provider[o.provider]     || 0) + 1;
    result.by_order_type[o.order_type] = (result.by_order_type[o.order_type] || 0) + 1;

    const created = new Date(o.created_date).getTime();
    if (now - created < day)       result.last_24h++;
    if (now - created < 7 * day)   result.last_7d++;

    const pair = `${o.from_currency}→${o.to_currency}`;
    result.top_pairs[pair] = (result.top_pairs[pair] || 0) + 1;

    if (o.sandbox) result.sandbox_count++; else result.live_count++;

    // Per-provider health
    if (!result.provider_health[o.provider]) {
      result.provider_health[o.provider] = { total: 0, done: 0, failed: 0, pending: 0, volume_usd: 0 };
    }
    const ph = result.provider_health[o.provider];
    ph.total++;
    ph.volume_usd += o.volume_usd || 0;
    if (o.status === 'DONE')     ph.done++;
    else if (['FAILED', 'EXPIRED'].includes(o.status)) ph.failed++;
    else ph.pending++;
  }

  result.top_pairs = Object.entries(result.top_pairs)
    .sort(([, a], [, b]) => b - a).slice(0, 10)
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
    if (provider)   filter.provider   = provider;
    if (order_type) filter.order_type = order_type;
    if (status)     filter.status     = status;
    if (user_email) filter.user_email = user_email;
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
      status: newStatus, status_history: updatedHistory, last_synced: new Date().toISOString(),
    });
    await base44.asServiceRole.entities.ErrorLog.create({
      level: 'info', source: 'swapxAdmin', action: 'manualStatusOverride',
      message: `Admin ${admin.email} → order ${orderId}: ${order.status} → ${newStatus}. ${reason || ''}`,
      context: JSON.stringify({ orderId, oldStatus: order.status, newStatus }),
    }).catch(() => {});
    return Response.json({ success: true });
  }

  // ── LIST ERROR LOGS ───────────────────────────────────────────────────────
  if (action === 'listErrorLogs') {
    const { level, source, resolved, limit = 50 } = body;
    const filter = {};
    if (level)   filter.level  = level;
    if (source)  filter.source = source;
    if (resolved !== undefined) filter.resolved = resolved;
    const logs = await base44.asServiceRole.entities.ErrorLog.filter(filter, '-created_date', limit);
    return Response.json({ logs, count: logs.length });
  }

  // ── RESOLVE ERROR ─────────────────────────────────────────────────────────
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
    return Response.json({ analytics: aggregateAnalytics(orders) });
  }

  // ── PROVIDER HEALTH ───────────────────────────────────────────────────────
  if (action === 'getProviderHealth') {
    const orders = await base44.asServiceRole.entities.InternalOrder.filter({}, '-created_date', 500);
    const analytics = aggregateAnalytics(orders);
    return Response.json({ provider_health: analytics.provider_health });
  }

  // ── BULK SYNC ─────────────────────────────────────────────────────────────
  if (action === 'bulkSyncOrders') {
    const { provider, hardSync } = body;
    const filter = {};
    if (provider) filter.provider = provider;

    const allOrders = await base44.asServiceRole.entities.InternalOrder.filter(filter, '-created_date', 500);

    // Hard sync: sync everything that has a provider_order_id.
    // Normal sync: skip already-terminal orders.
    const toSync = hardSync
      ? allOrders.filter(o => o.provider_order_id)
      : allOrders.filter(o => !TERMINAL_STATUSES.has(o.status) && o.provider_order_id);

    console.log(`[swapxAdmin] bulkSync: ${toSync.length} orders to sync (hardSync=${!!hardSync}, provider=${provider || 'all'})`);

    let updated = 0, failed = 0;
    const updates = [];
    for (const order of toSync) {
      const result = await syncSingleOrder(base44, order);
      if (result.updated) { updated++; updates.push({ id: order.provider_order_id, from: result.oldStatus, to: result.status }); }
      if (result.error)   failed++;
    }

    console.log(`[swapxAdmin] bulkSync complete: ${updated} updated, ${failed} failed`);
    if (updates.length) console.log(`[swapxAdmin] Status changes:`, JSON.stringify(updates));

    return Response.json({ synced: toSync.length, updated, failed, updates });
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});