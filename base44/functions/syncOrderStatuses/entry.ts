// syncOrderStatuses — background job that polls FF.io for all active orders
// and auto-expires orders past their expiration window.
// Designed to run on a schedule (every 5 min).
// Pass { hardSync: true } to also re-check already-terminal orders.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const API_KEY    = Deno.env.get("FIXEDFLOAT_API_KEY");
const API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const BASE_URL   = "https://ff.io/api/v2";

// FF status.order field → SwapOrder status mapping
const FF_STATUS_MAP = {
  NEW:       'NEW',
  PENDING:   'PENDING',
  EXCHANGE:  'EXCHANGE',
  WITHDRAW:  'WITHDRAW',
  DONE:      'DONE',
  EXPIRED:   'EXPIRED',
  EMERGENCY: 'EMERGENCY',
};

// Statuses considered terminal — never overwrite with a non-terminal status
const TERMINAL_STATUSES = new Set(['DONE', 'EXPIRED', 'EMERGENCY']);

const ACTIVE_STATUSES = ['NEW', 'PENDING', 'EXCHANGE', 'WITHDRAW'];
// Orders in NEW for longer than this are auto-expired (no deposit = abandoned)
const AUTO_EXPIRE_MINUTES = 30;

function sign(body) {
  return createHmac('sha256', API_SECRET).update(body).digest('hex');
}

async function fetchOrderStatus(id, token) {
  const body = JSON.stringify({ id, token });
  const res = await fetch(`${BASE_URL}/order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-API-KEY': API_KEY,
      'X-API-SIGN': sign(body),
    },
    body,
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) throw new Error(`FF HTTP ${res.status}`);
  const json = await res.json();
  if (json?.code !== 0) throw new Error(json?.msg || 'FF API error');
  return json.data;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (user?.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    let body = {};
    try { body = await req.clone().json(); } catch (_) {}
    const hardSync = !!body.hardSync;

    // Hard sync: fetch ALL orders with a token. Normal sync: active only.
    const activeOrders = hardSync
      ? await base44.asServiceRole.entities.SwapOrder.filter({}, '-created_date', 1000)
      : await base44.asServiceRole.entities.SwapOrder.filter({ status: ACTIVE_STATUSES }, '-created_date', 500);

    const ordersToCheck = hardSync
      ? activeOrders.filter(o => o.order_id && o.token)
      : activeOrders;

    if (!ordersToCheck || ordersToCheck.length === 0) {
      return Response.json({ message: 'No orders to sync', updated: 0, expired: 0 });
    }

    console.log(`[syncOrderStatuses] Checking ${ordersToCheck.length} orders (hardSync=${hardSync})`);

    let updated = 0;
    let expired = 0;
    let failed  = 0;
    const now = new Date();

    // Process in batches of 5 to avoid hammering FF API
    const BATCH_SIZE = 5;
    for (let i = 0; i < ordersToCheck.length; i += BATCH_SIZE) {
      const batch = ordersToCheck.slice(i, i + BATCH_SIZE);

      await Promise.all(batch.map(async (order) => {
        try {
          // Auto-expire NEW orders past AUTO_EXPIRE_MINUTES with no token (skip on hardSync)
          if (!hardSync && order.status === 'NEW') {
            const createdAt = order.created_date ? new Date(order.created_date) : null;
            const minutesOld = createdAt ? (now - createdAt) / 60000 : 0;

            if (!order.token && minutesOld > AUTO_EXPIRE_MINUTES) {
              await base44.asServiceRole.entities.SwapOrder.update(order.id, {
                status: 'EXPIRED',
                last_checked: now.toISOString(),
              });
              expired++;
              console.log(`[syncOrderStatuses] Auto-expired (no token): ${order.order_id}`);
              return;
            }

            if (order.expires_at && new Date(order.expires_at) < now) {
              await base44.asServiceRole.entities.SwapOrder.update(order.id, {
                status: 'EXPIRED',
                last_checked: now.toISOString(),
              });
              expired++;
              console.log(`[syncOrderStatuses] Auto-expired (past expires_at): ${order.order_id}`);
              return;
            }
          }

          // Skip orders without a token (can't query FF)
          if (!order.token || !order.order_id) {
            await base44.asServiceRole.entities.SwapOrder.update(order.id, { last_checked: now.toISOString() });
            return;
          }

          // Fetch live status from FF
          const ffData = await fetchOrderStatus(order.order_id, order.token);
          // FF returns status as an object: { order: "DONE", payment: "..." }
          const rawStatus = ffData?.status?.order ?? ffData?.status;
          const newStatus = FF_STATUS_MAP[rawStatus] || null;

          console.log(`[syncOrderStatuses] ${order.order_id}: DB=${order.status} FF=${rawStatus} → mapped=${newStatus}`);

          const updatePayload = { last_checked: now.toISOString() };

          if (newStatus && newStatus !== order.status) {
            // On hardSync, allow updating terminal statuses too. On normal sync, never downgrade terminal.
            if (!hardSync && TERMINAL_STATUSES.has(order.status)) {
              console.log(`[syncOrderStatuses] Skipping terminal override for ${order.order_id} (${order.status})`);
            } else {
              updatePayload.status = newStatus;
              console.log(`[syncOrderStatuses] Updated ${order.order_id}: ${order.status} → ${newStatus} @ ${now.toISOString()}`);
              updated++;
            }
          }

          // Sync tx hashes if available
          if (ffData?.from?.tx?.id && ffData.from.tx.id !== order.from_tx_hash) {
            updatePayload.from_tx_hash = ffData.from.tx.id;
          }
          if (ffData?.to?.tx?.id && ffData.to.tx.id !== order.to_tx_hash) {
            updatePayload.to_tx_hash = ffData.to.tx.id;
          }

          await base44.asServiceRole.entities.SwapOrder.update(order.id, updatePayload);

        } catch (err) {
          failed++;
          console.error(`[syncOrderStatuses] Failed for order ${order.order_id}: ${err.message}`);
          try {
            await base44.asServiceRole.entities.SwapOrder.update(order.id, { last_checked: now.toISOString() });
          } catch {}
        }
      }));

      // Small delay between batches to be gentle on FF rate limits
      if (i + BATCH_SIZE < ordersToCheck.length) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    const summary = {
      message: 'Sync complete',
      checked: ordersToCheck.length,
      updated,
      expired,
      failed,
      hardSync,
      timestamp: now.toISOString(),
    };
    console.log('[syncOrderStatuses]', JSON.stringify(summary));
    return Response.json(summary);

  } catch (err) {
    console.error('[syncOrderStatuses] Fatal:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});