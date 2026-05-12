// TransFi Ramp — signed widget URL + order status + webhook handler
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { createHmac } from 'node:crypto';

const WIDGET_BASE = (Deno.env.get('TRANSFI_WIDGET_URL') || 'https://sandbox-buy.transfi.com').replace(/\s+/g, '').replace(/\/+$/, '');
const API_KEY    = (Deno.env.get('TRANSFI_API_KEY')    || '').replace(/\s+/g, '');
const SECRET     = (Deno.env.get('TRANSFI_SECRET')     || '').replace(/\s+/g, '');
const API_BASE   = (Deno.env.get('TRANSFI_BASE_URL')   || 'https://sandbox-api.transfi.com/v3').replace(/\s+/g, '').replace(/\/+$/, '');
const MID        = (Deno.env.get('TRANSFI_MID')        || '').replace(/\s+/g, '');

// --- helpers ---

function buildSignedUrl(params) {
  const ordered = { apiKey: API_KEY, ...params };
  const qs = Object.entries(ordered)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  const signature = createHmac('sha256', SECRET).update(qs).digest('base64');
  return `${WIDGET_BASE}/?${qs}&signature=${encodeURIComponent(signature)}`;
}

function basicAuthHeader() {
  return 'Basic ' + btoa(`${API_KEY}:${SECRET}`);
}

async function transfiGet(path) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: {
      'Authorization': basicAuthHeader(),
      'mid': MID,
      'Content-Type': 'application/json',
    },
  });
  const text = await res.text();
  try { return { status: res.status, data: JSON.parse(text) }; }
  catch { return { status: res.status, data: { raw: text } }; }
}

// Status map: TransFi → internal
const STATUS_MAP = {
  COMPLETED:  'DONE',
  SUCCESS:    'DONE',
  PENDING:    'PENDING',
  PROCESSING: 'EXCHANGE',
  INITIATED:  'EXCHANGE',
  FAILED:     'EXPIRED',
  CANCELLED:  'EXPIRED',
  EXPIRED:    'EXPIRED',
};

// ---  main handler ---

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') {
      return Response.json({ error: 'Method not allowed' }, { status: 405 });
    }

    const body = await req.json().catch(() => ({}));
    const base44 = createClientFromRequest(req);

    // ── CREATE ORDER ────────────────────────────────────────────────────────
    if (body.action === 'createOrder') {
      const { walletAddress, fiatAmount, fiatCurrency, cryptoCurrency, cryptoNetwork, paymentType } = body.params || {};

      if (!walletAddress)   return Response.json({ error: 'Wallet address is required' }, { status: 400 });
      if (!cryptoCurrency)  return Response.json({ error: 'Crypto currency is required' }, { status: 400 });
      if (!fiatAmount || parseFloat(fiatAmount) <= 0) return Response.json({ error: 'Invalid fiat amount' }, { status: 400 });

      const user = await base44.auth.me().catch(() => null);

      const widgetParams = {};
      widgetParams.cryptoTicker  = cryptoCurrency.toUpperCase();
      if (cryptoNetwork)  widgetParams.cryptoNetwork = cryptoNetwork;
      widgetParams.fiatTicker    = (fiatCurrency || 'USD').toUpperCase();
      widgetParams.fiatAmount    = String(fiatAmount);
      widgetParams.walletAddress = walletAddress;
      if (paymentType === 'bank') widgetParams.paymentCode = `${(fiatCurrency || 'USD').toUpperCase()}_BANK_TRANSFER`;
      if (user?.email)    widgetParams.email = user.email;

      const paymentUrl = buildSignedUrl(widgetParams);
      console.log('[TransFi] Widget URL generated for', cryptoCurrency, fiatAmount, fiatCurrency);

      // Persist order intent (non-fatal)
      let savedOrderId = null;
      try {
        const saved = await base44.asServiceRole.entities.TransfiOrder.create({
          transfi_order_id: `intent_${Date.now()}`,
          user_email:       user?.email || 'guest',
          fiat_amount:      parseFloat(fiatAmount) || 0,
          fiat_currency:    fiatCurrency || 'USD',
          crypto_currency:  cryptoCurrency,
          crypto_network:   cryptoNetwork || '',
          wallet_address:   walletAddress,
          payment_type:     paymentType || 'card',
          status:           'PENDING',
          payment_url:      paymentUrl,
          last_updated:     new Date().toISOString(),
        });
        savedOrderId = saved.id;
      } catch (e) {
        console.warn('[TransFi] Could not save order intent:', e.message);
      }

      return Response.json({ paymentUrl, orderId: savedOrderId });
    }

    // ── GET ORDER STATUS ─────────────────────────────────────────────────────
    if (body.action === 'getOrderStatus') {
      const { orderId } = body;
      if (!orderId) return Response.json({ error: 'orderId required' }, { status: 400 });

      const user = await base44.auth.me().catch(() => null);

      // Fetch from DB
      const orders = await base44.asServiceRole.entities.TransfiOrder.filter({ id: orderId });
      if (!orders.length) return Response.json({ error: 'Order not found' }, { status: 404 });

      const order = orders[0];

      // Optional: fetch live status from TransFi if we have a real transfi_order_id
      if (order.transfi_order_id && !order.transfi_order_id.startsWith('intent_')) {
        try {
          const { status, data } = await transfiGet(`/orders/${order.transfi_order_id}`);
          if (status === 200 && data?.status) {
            const mapped = STATUS_MAP[data.status?.toUpperCase()] || order.status;
            if (mapped !== order.status) {
              await base44.asServiceRole.entities.TransfiOrder.update(order.id, {
                status: mapped,
                raw_response: JSON.stringify(data),
                last_updated: new Date().toISOString(),
              });
              order.status = mapped;
            }
          }
        } catch (e) {
          console.warn('[TransFi] Live status fetch failed:', e.message);
        }
      }

      return Response.json({
        id:             order.id,
        transfiOrderId: order.transfi_order_id,
        status:         order.status,
        fiatAmount:     order.fiat_amount,
        fiatCurrency:   order.fiat_currency,
        cryptoCurrency: order.crypto_currency,
        cryptoNetwork:  order.crypto_network,
        walletAddress:  order.wallet_address,
        paymentUrl:     order.payment_url,
        lastUpdated:    order.last_updated,
        createdAt:      order.created_date,
      });
    }

    // ── LIST USER ORDERS ─────────────────────────────────────────────────────
    if (body.action === 'listMyOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

      const orders = await base44.asServiceRole.entities.TransfiOrder.filter(
        { user_email: user.email },
        '-created_date',
        20
      );
      return Response.json({ orders });
    }

    // ── ADMIN: LIST ALL ORDERS ───────────────────────────────────────────────
    if (body.action === 'adminListOrders') {
      const user = await base44.auth.me().catch(() => null);
      if (user?.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

      const { filterStatus, filterEmail, limit = 50 } = body;
      const filter = {};
      if (filterStatus) filter.status = filterStatus;
      if (filterEmail)  filter.user_email = filterEmail;

      const orders = await base44.asServiceRole.entities.TransfiOrder.filter(filter, '-created_date', limit);
      return Response.json({ orders });
    }

    // ── WEBHOOK ──────────────────────────────────────────────────────────────
    if (body.action === 'webhook') {
      const payload = body.payload || body;
      const { orderId, status, transactionId } = payload;

      console.log('[TransFi] Webhook received:', JSON.stringify(payload).substring(0, 200));

      if (!orderId && !transactionId) {
        return Response.json({ received: true, note: 'no orderId' });
      }

      const mappedStatus = STATUS_MAP[(status || '').toUpperCase()] || 'PENDING';

      try {
        // Try matching by transfi_order_id
        const lookupId = orderId || transactionId;
        const orders = await base44.asServiceRole.entities.TransfiOrder.filter({ transfi_order_id: lookupId });

        if (orders.length > 0) {
          await base44.asServiceRole.entities.TransfiOrder.update(orders[0].id, {
            status:          mappedStatus,
            webhook_payload: JSON.stringify(payload),
            last_updated:    new Date().toISOString(),
          });
          console.log('[TransFi] Webhook: updated order', orders[0].id, '→', mappedStatus);
        } else {
          // Create a record from webhook if we don't have it yet
          await base44.asServiceRole.entities.TransfiOrder.create({
            transfi_order_id: lookupId,
            user_email:       payload.email || 'webhook',
            fiat_amount:      parseFloat(payload.fiatAmount) || 0,
            fiat_currency:    payload.fiatCurrency || 'USD',
            crypto_currency:  payload.cryptoCurrency || '',
            crypto_network:   payload.network || '',
            wallet_address:   payload.walletAddress || '',
            payment_type:     'card',
            status:           mappedStatus,
            webhook_payload:  JSON.stringify(payload),
            last_updated:     new Date().toISOString(),
          });
          console.log('[TransFi] Webhook: created new order record for', lookupId);
        }
      } catch (e) {
        console.error('[TransFi] Webhook DB error:', e.message);
      }

      return Response.json({ received: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });

  } catch (err) {
    console.error('[TransFi] Unhandled error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});