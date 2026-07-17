// ChangeNOW API proxy + order persistence engine
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const API_KEY = Deno.env.get("CHANGENOW_API_KEY");
const BASE = "https://api.changenow.io/v2";

function getClientIP(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

async function getGeoData(ip) {
  if (!ip || ip === 'unknown') return {};
  try {
    const res = await fetch(`https://ipapi.co/${ip}/json/`, { headers: { 'User-Agent': 'SwapX/1.0' } });
    if (!res.ok) return {};
    const data = await res.json();
    return { country: data.country_name || null, region: data.region || null, city: data.city || null };
  } catch { return {}; }
}

const headers = () => ({
  'Content-Type': 'application/json',
  'x-changenow-api-key': API_KEY,
});

// ChangeNOW status → internal SwapX status
const CN_STATUS_MAP = {
  waiting:    'AWAITING_DEPOSIT',
  confirming: 'RECEIVED',
  exchanging: 'EXCHANGING',
  sending:    'SENDING',
  finished:   'DONE',
  failed:     'FAILED',
  refunded:   'REFUNDED',
  expired:    'EXPIRED',
  verifying:  'RECEIVED',
};

// Active statuses that still need polling
const ACTIVE_CN_STATUSES = ['AWAITING_DEPOSIT', 'RECEIVED', 'EXCHANGING', 'SENDING'];

// Terminal statuses — never overwritten by a normal sync (only hard sync may)
const TERMINAL_CN_STATUSES = new Set(['DONE', 'FAILED', 'EXPIRED', 'REFUNDED']);

function normalizeStatus(cnStatus) {
  return CN_STATUS_MAP[cnStatus?.toLowerCase()] || 'PENDING';
}

// ── ChangeNOW API calls ──────────────────────────────────────────────────────

async function getCurrencies() {
  const res = await fetch(`${BASE}/exchange/currencies?active=true&flow=standard`, { headers: headers() });
  return res.json();
}

function ccyParams(prefix, ticker, network) {
  let p = `${prefix}Currency=${encodeURIComponent(ticker)}`;
  if (network && network !== ticker) p += `&${prefix}Network=${encodeURIComponent(network)}`;
  return p;
}

async function getMinAmount(fromTicker, toTicker, fromNetwork, toNetwork) {
  const q = `${ccyParams('from', fromTicker, fromNetwork)}&${ccyParams('to', toTicker, toNetwork)}&flow=standard`;
  const res = await fetch(`${BASE}/exchange/min-amount?${q}`, { headers: headers() });
  return res.json();
}

async function getEstimate(fromTicker, toTicker, fromAmount, fromNetwork, toNetwork) {
  const q = `${ccyParams('from', fromTicker, fromNetwork)}&${ccyParams('to', toTicker, toNetwork)}&fromAmount=${fromAmount}&flow=standard&type=direct`;
  const res = await fetch(`${BASE}/exchange/estimated-amount?${q}`, { headers: headers() });
  return res.json();
}

async function createCNTransaction(fromTicker, toTicker, fromAmount, address, refundAddress, fromNetwork, toNetwork) {
  const body = {
    fromCurrency: fromTicker,
    toCurrency: toTicker,
    fromAmount,
    address,
    flow: 'standard',
    type: 'direct',
  };
  if (refundAddress) body.refundAddress = refundAddress;
  if (fromNetwork && fromNetwork !== fromTicker) body.fromNetwork = fromNetwork;
  if (toNetwork && toNetwork !== toTicker) body.toNetwork = toNetwork;
  const res = await fetch(`${BASE}/exchange`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body),
  });
  return res.json();
}

async function getCNTransaction(id) {
  const res = await fetch(`${BASE}/exchange/by-id?id=${id}`, { headers: headers() });
  return res.json();
}

// ── Order persistence helpers ────────────────────────────────────────────────

async function persistOrder(base44, cnData, params, meta = {}) {
  const status = normalizeStatus(cnData.status);
  const record = {
    provider: 'changenow',
    order_type: 'swap',
    provider_order_id: cnData.id,
    from_currency: (cnData.fromCurrency || params.fromCurrency || '').toUpperCase(),
    to_currency: (cnData.toCurrency || params.toCurrency || '').toUpperCase(),
    from_amount: cnData.fromAmount || params.fromAmount || 0,
    to_amount: cnData.toAmount || cnData.expectedAmountTo || 0,
    deposit_address: cnData.payinAddress || '',
    recipient_address: cnData.payoutAddress || params.address || '',
    user_email: params.email || params.userEmail || null,
    status,
    status_history: JSON.stringify([{ status, timestamp: new Date().toISOString() }]),
    raw_provider_response: JSON.stringify(cnData),
    last_synced: new Date().toISOString(),
    sandbox: Deno.env.get('SWAPX_SANDBOX') === 'true',
    ip_address: meta.ip_address || null,
    country: meta.country || null,
    user_agent: meta.user_agent || null,
    ref_source: meta.ref_source || 'direct',
  };

  const created = await base44.asServiceRole.entities.InternalOrder.create(record);
  console.log(`[ChangeNOW] Persisted order: ${cnData.id} → internal id: ${created.id}`);
  return created;
}

async function logError(base44, action, message, context) {
  try {
    await base44.asServiceRole.entities.ErrorLog.create({
      level: 'error',
      source: 'changenow',
      action,
      message,
      context: JSON.stringify(context),
    });
  } catch (e) {
    console.error('[ChangeNOW] Failed to log error:', e.message);
  }
}

// ── Sync engine ──────────────────────────────────────────────────────────────

async function syncChangeNowStatuses(base44, hardSync = false) {
  // Fetch all ChangeNOW internal orders
  const allOrders = await base44.asServiceRole.entities.InternalOrder.filter(
    { provider: 'changenow' }, '-created_date', 1000
  );

  // Hard sync: check ALL orders with a provider_order_id (including terminal).
  // Normal sync: only active (non-terminal) orders.
  const toCheck = hardSync
    ? (allOrders || []).filter(o => o.provider_order_id)
    : (allOrders || []).filter(o => ACTIVE_CN_STATUSES.includes(o.status) && o.provider_order_id);

  console.log(`[ChangeNOW Sync] ${toCheck.length} orders to check (hardSync=${hardSync})`);

  let updated = 0, failed = 0;
  const now = new Date();

  for (const order of toCheck) {
    try {
      const cn = await getCNTransaction(order.provider_order_id);
      if (cn?.error) throw new Error(cn.message || cn.error);

      const newStatus = normalizeStatus(cn.status);
      const updatePayload = { last_synced: now.toISOString() };

      console.log(`[ChangeNOW Sync] ${order.provider_order_id}: DB=${order.status} CN=${cn.status} → mapped=${newStatus}`);

      if (newStatus && newStatus !== order.status) {
        // Normal sync never overwrites a terminal status; hard sync allows it.
        if (!hardSync && TERMINAL_CN_STATUSES.has(order.status)) {
          console.log(`[ChangeNOW Sync] Skipping terminal override for ${order.provider_order_id} (${order.status})`);
        } else {
          const history = order.status_history ? JSON.parse(order.status_history) : [];
          history.push({ status: newStatus, timestamp: now.toISOString() });
          updatePayload.status = newStatus;
          updatePayload.status_history = JSON.stringify(history);
          console.log(`[ChangeNOW Sync] Updated ${order.provider_order_id}: ${order.status} → ${newStatus} @ ${now.toISOString()}`);
          updated++;
        }
      }

      // Sync payout amount when finalized
      const liveAmount = cn.amountTo || cn.expectedAmountTo;
      if (liveAmount && liveAmount !== order.to_amount) {
        updatePayload.to_amount = liveAmount;
      }

      // Sync addresses
      if (cn.payinAddress && cn.payinAddress !== order.deposit_address) {
        updatePayload.deposit_address = cn.payinAddress;
      }
      if (cn.payoutAddress && cn.payoutAddress !== order.recipient_address) {
        updatePayload.recipient_address = cn.payoutAddress;
      }

      // Sync transaction hashes
      if (cn.payinTxId && cn.payinTxId !== order.from_tx_hash) {
        updatePayload.from_tx_hash = cn.payinTxId;
      }
      if (cn.payoutTxId && cn.payoutTxId !== order.to_tx_hash) {
        updatePayload.to_tx_hash = cn.payoutTxId;
      }

      // Persist the raw provider response so the modal has full detail
      if (Object.keys(updatePayload).length > 1) {
        updatePayload.raw_provider_response = JSON.stringify(cn);
      }

      await base44.asServiceRole.entities.InternalOrder.update(order.id, updatePayload);
    } catch (err) {
      failed++;
      console.error(`[ChangeNOW Sync] Failed for ${order.provider_order_id}: ${err.message}`);
      await logError(base44, 'syncStatuses', err.message, { orderId: order.provider_order_id });
    }
  }

  return { checked: toCheck.length, updated, failed, hardSync };
}

// ── Request handler ──────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const { action, params = {} } = body;

    let result;

    switch (action) {
      case 'getCurrencies':
        result = await getCurrencies();
        break;

      case 'getMinAmount':
        result = await getMinAmount(params.fromCurrency, params.toCurrency, params.fromNetwork, params.toNetwork);
        break;

      case 'getEstimate':
        result = await getEstimate(params.fromCurrency, params.toCurrency, params.fromAmount, params.fromNetwork, params.toNetwork);
        break;

      case 'createTransaction': {
        const cnData = await createCNTransaction(
          params.fromCurrency, params.toCurrency,
          params.fromAmount, params.address, params.refundAddress,
          params.fromNetwork, params.toNetwork
        );

        if (cnData?.error) {
          await logError(base44, 'createTransaction', cnData.message || cnData.error, params);
          result = cnData;
          break;
        }

        // Capture user email for order ownership
        const txUser = await base44.auth.me().catch(() => null);
        if (txUser?.email) {
          params.email = txUser.email;
        }

        // Capture visitor metadata (same as FixedFloat)
        const ip_address = getClientIP(req);
        const geo = await getGeoData(ip_address).catch(() => ({}));
        const meta = {
          ip_address,
          country: geo.country || null,
          user_agent: req.headers.get('user-agent') || null,
          ref_source: params.refSource || 'direct',
        };

        // Persist to InternalOrder (non-blocking — don't fail the swap if DB write fails)
        try {
          await persistOrder(base44, cnData, params, meta);
        } catch (e) {
          console.error('[ChangeNOW] Order persistence failed:', e.message);
          await logError(base44, 'persistOrder', e.message, { cnId: cnData.id });
        }

        result = cnData;
        break;
      }

      case 'getTransaction':
        result = await getCNTransaction(params.id);
        break;

      case 'adminListOrders': {
        // Admin: read persisted ChangeNOW orders from InternalOrder
        const user = await base44.auth.me();
        if (user?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

        const orders = await base44.asServiceRole.entities.InternalOrder.filter(
          { provider: 'changenow' }, '-created_date', params.limit || 200
        );
        result = { orders: orders || [] };
        break;
      }

      case 'syncStatuses': {
        const user = await base44.auth.me();
        if (user?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

        result = await syncChangeNowStatuses(base44, !!params.hardSync);
        break;
      }

      // Called by scheduled automation (no user auth — uses service role)
      case 'scheduledSync': {
        result = await syncChangeNowStatuses(base44);
        break;
      }

      default:
        return Response.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }

    return Response.json(result);
  } catch (error) {
    console.error('[ChangeNOW] Error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});