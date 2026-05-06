// syncOrderStatuses — background job that polls FF.io for all active orders
// and auto-expires orders past their expiration window.
// Designed to run on a schedule (every 5 min).

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const API_KEY    = Deno.env.get("FIXEDFLOAT_API_KEY");
const API_SECRET = Deno.env.get("FIXEDFLOAT_API_SECRET");
const BASE_URL   = "https://ff.io/api/v2";

// FF status → our internal status mapping
const FF_STATUS_MAP = {
  NEW:      'NEW',
  PENDING:  'PENDING',
  EXCHANGE: 'EXCHANGE',
  WITHDRAW: 'WITHDRAW',
  DONE:     'DONE',
  EXPIRED:  'EXPIRED',
  EMERGENCY:'EMERGENCY',
};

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

    // Fetch all orders that are still in an active state
    const activeOrders = await base44.asServiceRole.entities.SwapOrder.filter(
      { status: ACTIVE_STATUSES },
      '-created_date',
      500
    );

    if (!activeOrders || activeOrders.length === 0) {
      return Response.json({ message: 'No active orders to sync', updated: 0, expired: 0 });
    }

    console.log(`[syncOrderStatuses] Checking ${activeOrders.length} active orders`);

    let updated = 0;
    let expired = 0;
    let failed  = 0;
    const now = new Date();

    // Process in batches of 5 to avoid hammering FF API
    const BATCH_SIZE = 5;
    for (let i = 0; i < activeOrders.length; i += BATCH_SIZE) {
      const batch = activeOrders.slice(i, i + BATCH_SIZE);

      await Promise.all(batch.map(async (order) => {
        try {
          // Auto-expire NEW orders past AUTO_EXPIRE_MINUTES with no token
          if (order.status === 'NEW') {
            const createdAt = order.created_date ? new Date(order.created_date) : null;
            const minutesOld = createdAt ? (now - createdAt) / 60000 : 0;

            // If no token we can't check FF — just expire if old enough
            if (!order.token && minutesOld > AUTO_EXPIRE_MINUTES) {
              await base44.asServiceRole.entities.SwapOrder.update(order.id, {
                status: 'EXPIRED',
                last_checked: now.toISOString(),
              });
              expired++;
              console.log(`[syncOrderStatuses] Auto-expired (no token): ${order.order_id}`);
              return;
            }

            // Also auto-expire if past expires_at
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
            await base44.asServiceRole.entities.SwapOrder.update(order.id, {
              last_checked: now.toISOString(),
            });
            return;
          }

          // Fetch live status from FF
          const ffData = await fetchOrderStatus(order.order_id, order.token);
          const newStatus = FF_STATUS_MAP[ffData?.status?.order] || order.status;
          const updatePayload = { last_checked: now.toISOString() };

          if (newStatus !== order.status) {
            updatePayload.status = newStatus;
            console.log(`[syncOrderStatuses] ${order.order_id}: ${order.status} → ${newStatus}`);
            updated++;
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
          // Still stamp last_checked so we know we tried
          try {
            await base44.asServiceRole.entities.SwapOrder.update(order.id, {
              last_checked: now.toISOString(),
            });
          } catch {}
        }
      }));

      // Small delay between batches to be gentle on FF rate limits
      if (i + BATCH_SIZE < activeOrders.length) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    const summary = {
      message: 'Sync complete',
      checked: activeOrders.length,
      updated,
      expired,
      failed,
      timestamp: now.toISOString(),
    };
    console.log('[syncOrderStatuses]', JSON.stringify(summary));
    return Response.json(summary);

  } catch (err) {
    console.error('[syncOrderStatuses] Fatal:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});